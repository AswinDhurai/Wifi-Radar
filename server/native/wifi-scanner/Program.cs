using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace WifiScanner
{
    internal static class Program
    {
        public static int Main()
        {
            try
            {
                var networks = NativeWifiScanner.Scan();
                Console.OutputEncoding = Encoding.UTF8;
                Console.WriteLine(SerializeJson(networks));
                return 0;
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine("Native Wi-Fi scan error: " + ex.Message);
                return 1;
            }
        }

        private static string SerializeJson(List<RawWifiNetworkDto> items)
        {
            var sb = new StringBuilder();
            sb.Append('[');
            for (int i = 0; i < items.Count; i++)
            {
                if (i > 0) sb.Append(',');
                var item = items[i];
                sb.Append('{');
                sb.Append("\"ssid\":\"").Append(EscapeJson(item.Ssid)).Append("\",");
                sb.Append("\"bssid\":\"").Append(EscapeJson(item.Bssid)).Append("\",");
                sb.Append("\"signal\":").Append(item.Signal.HasValue ? item.Signal.Value.ToString() : "null").Append(',');
                sb.Append("\"rawSignal\":").Append(item.RawSignal).Append(',');
                sb.Append("\"signalUnit\":\"").Append(EscapeJson(item.SignalUnit)).Append("\",");
                sb.Append("\"frequency\":").Append(item.Frequency.HasValue ? item.Frequency.Value.ToString() : "null").Append(',');
                sb.Append("\"channel\":").Append(item.Channel.HasValue ? item.Channel.Value.ToString() : "null").Append(',');
                sb.Append("\"security\":\"").Append(EscapeJson(item.Security)).Append("\",");
                sb.Append("\"connected\":").Append(item.Connected ? "true" : "false").Append(',');
                sb.Append("\"source\":\"").Append(EscapeJson(item.Source)).Append("\",");
                sb.Append("\"timestamp\":").Append(item.Timestamp);
                sb.Append('}');
            }
            sb.Append(']');
            return sb.ToString();
        }

        private static string EscapeJson(string s)
        {
            if (string.IsNullOrEmpty(s)) return string.Empty;
            var sb = new StringBuilder(s.Length);
            foreach (char c in s)
            {
                switch (c)
                {
                    case '"': sb.Append("\\\""); break;
                    case '\\': sb.Append("\\\\"); break;
                    case '\b': sb.Append("\\b"); break;
                    case '\f': sb.Append("\\f"); break;
                    case '\n': sb.Append("\\n"); break;
                    case '\r': sb.Append("\\r"); break;
                    case '\t': sb.Append("\\t"); break;
                    default:
                        if (c < ' ')
                            sb.Append("\\u").Append(((int)c).ToString("x4"));
                        else
                            sb.Append(c);
                        break;
                }
            }
            return sb.ToString();
        }
    }

    internal sealed class RawWifiNetworkDto
    {
        public string Ssid { get; set; }
        public string Bssid { get; set; }
        public int? Signal { get; set; }
        public int RawSignal { get; set; }
        public string SignalUnit { get; set; }
        public int? Frequency { get; set; }
        public int? Channel { get; set; }
        public string Security { get; set; }
        public bool Connected { get; set; }
        public string Source { get; set; }
        public long Timestamp { get; set; }
    }

    internal static class NativeWifiScanner
    {
        private const uint WlanApiVersion = 2;
        private const uint ErrorSuccess = 0;

        public static List<RawWifiNetworkDto> Scan()
        {
            var results = new List<RawWifiNetworkDto>();
            var now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();

            uint negotiatedVersion;
            IntPtr clientHandle;
            uint status = WlanOpenHandle(WlanApiVersion, IntPtr.Zero, out negotiatedVersion, out clientHandle);
            if (status != ErrorSuccess)
            {
                throw new InvalidOperationException("WlanOpenHandle failed with code " + status);
            }

            try
            {
                IntPtr interfaceListPtr;
                status = WlanEnumInterfaces(clientHandle, IntPtr.Zero, out interfaceListPtr);
                if (status != ErrorSuccess)
                {
                    throw new InvalidOperationException("WlanEnumInterfaces failed with code " + status);
                }

                try
                {
                    var interfaceCount = Marshal.ReadInt32(interfaceListPtr, 0);
                    var currentOffset = 8;
                    var infoSize = Marshal.SizeOf(typeof(WLAN_INTERFACE_INFO));

                    for (int i = 0; i < interfaceCount; i++)
                    {
                        var ifacePtr = IntPtr.Add(interfaceListPtr, currentOffset + i * infoSize);
                        var ifaceInfo = (WLAN_INTERFACE_INFO)Marshal.PtrToStructure(ifacePtr, typeof(WLAN_INTERFACE_INFO));
                        var ifaceGuid = ifaceInfo.InterfaceGuid;

                        WlanScan(clientHandle, ref ifaceGuid, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero);
                        Thread.Sleep(350);

                        var connectedBssid = GetConnectedBssid(clientHandle, ref ifaceGuid);
                        var securityBySsid = GetSecurityBySsid(clientHandle, ref ifaceGuid);

                        IntPtr bssListPtr;
                        status = WlanGetNetworkBssList(
                            clientHandle,
                            ref ifaceGuid,
                            IntPtr.Zero,
                            DOT11_BSS_TYPE.dot11_BSS_type_any,
                            false,
                            IntPtr.Zero,
                            out bssListPtr);

                        if (status != ErrorSuccess || bssListPtr == IntPtr.Zero)
                        {
                            continue;
                        }

                        try
                        {
                            var bssCount = Marshal.ReadInt32(bssListPtr, 4);
                            var entrySize = Marshal.SizeOf(typeof(WLAN_BSS_ENTRY));
                            var entryStart = IntPtr.Add(bssListPtr, 8);

                            for (int j = 0; j < bssCount; j++)
                            {
                                var entryPtr = IntPtr.Add(entryStart, j * entrySize);
                                var entry = (WLAN_BSS_ENTRY)Marshal.PtrToStructure(entryPtr, typeof(WLAN_BSS_ENTRY));

                                var ssid = DecodeSsid(entry.dot11Ssid);
                                var bssid = FormatMac(entry.dot11Bssid);
                                int? freqMhz = entry.ulChCenterFrequency > 0
                                    ? (int?)Math.Round(entry.ulChCenterFrequency / 1000.0)
                                    : null;
                                var channel = FrequencyToChannel(freqMhz);
                                string sec;
                                var security = securityBySsid.TryGetValue(ssid, out sec) ? sec : "Unknown";

                                results.Add(new RawWifiNetworkDto
                                {
                                    Ssid = ssid,
                                    Bssid = bssid,
                                    Signal = entry.lRssi,
                                    RawSignal = entry.lRssi,
                                    SignalUnit = "dBm",
                                    Frequency = freqMhz,
                                    Channel = channel,
                                    Security = security,
                                    Connected = string.Equals(bssid, connectedBssid, StringComparison.OrdinalIgnoreCase),
                                    Source = "native-wifi",
                                    Timestamp = now
                                });
                            }
                        }
                        finally
                        {
                            WlanFreeMemory(bssListPtr);
                        }
                    }
                }
                finally
                {
                    WlanFreeMemory(interfaceListPtr);
                }
            }
            finally
            {
                WlanCloseHandle(clientHandle, IntPtr.Zero);
            }

            return results;
        }

        private static string GetConnectedBssid(IntPtr clientHandle, ref Guid ifaceGuid)
        {
            IntPtr dataPtr;
            uint dataSize;
            uint status = WlanQueryInterface(
                clientHandle,
                ref ifaceGuid,
                WLAN_INTF_OPCODE.wlan_intf_opcode_current_connection,
                IntPtr.Zero,
                out dataSize,
                out dataPtr,
                IntPtr.Zero);

            if (status != ErrorSuccess || dataPtr == IntPtr.Zero)
            {
                return null;
            }

            try
            {
                var attrs = (WLAN_CONNECTION_ATTRIBUTES)Marshal.PtrToStructure(dataPtr, typeof(WLAN_CONNECTION_ATTRIBUTES));
                if (attrs.isState != WLAN_INTERFACE_STATE.wlan_interface_state_connected)
                {
                    return null;
                }
                return FormatMac(attrs.wlanAssociationAttributes.dot11Bssid);
            }
            finally
            {
                WlanFreeMemory(dataPtr);
            }
        }

        private static Dictionary<string, string> GetSecurityBySsid(IntPtr clientHandle, ref Guid ifaceGuid)
        {
            var map = new Dictionary<string, string>(StringComparer.Ordinal);
            IntPtr listPtr;
            uint status = WlanGetAvailableNetworkList(clientHandle, ref ifaceGuid, 0, IntPtr.Zero, out listPtr);
            if (status != ErrorSuccess || listPtr == IntPtr.Zero)
            {
                return map;
            }

            try
            {
                var count = Marshal.ReadInt32(listPtr, 0);
                var itemSize = Marshal.SizeOf(typeof(WLAN_AVAILABLE_NETWORK));
                var start = IntPtr.Add(listPtr, 8);

                for (int i = 0; i < count; i++)
                {
                    var itemPtr = IntPtr.Add(start, i * itemSize);
                    var net = (WLAN_AVAILABLE_NETWORK)Marshal.PtrToStructure(itemPtr, typeof(WLAN_AVAILABLE_NETWORK));
                    var ssid = DecodeSsid(net.dot11Ssid);
                    if (!map.ContainsKey(ssid))
                    {
                        map[ssid] = FormatAuthAlgorithm(net.dot11DefaultAuthAlgorithm);
                    }
                }
            }
            finally
            {
                WlanFreeMemory(listPtr);
            }

            return map;
        }

        private static string DecodeSsid(DOT11_SSID ssid)
        {
            if (ssid.uSSIDLength == 0 || ssid.ucSSID == null)
            {
                return string.Empty;
            }
            int len = (int)Math.Min(ssid.uSSIDLength, (uint)ssid.ucSSID.Length);
            return Encoding.UTF8.GetString(ssid.ucSSID, 0, len).TrimEnd('\0');
        }

        private static string FormatMac(byte[] mac)
        {
            if (mac == null || mac.Length < 6)
            {
                return "00:00:00:00:00:00";
            }
            return string.Format("{0:X2}:{1:X2}:{2:X2}:{3:X2}:{4:X2}:{5:X2}",
                mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);
        }

        private static int? FrequencyToChannel(int? freqMhz)
        {
            if (!freqMhz.HasValue) return null;
            int f = freqMhz.Value;
            if (f == 2484) return 14;
            if (f >= 2412 && f <= 2472) return (f - 2407) / 5;
            if (f >= 5180 && f <= 5885) return (f - 5000) / 5;
            if (f >= 5955 && f <= 7115) return (f - 5950) / 5;
            return null;
        }

        private static string FormatAuthAlgorithm(DOT11_AUTH_ALGORITHM auth)
        {
            switch (auth)
            {
                case DOT11_AUTH_ALGORITHM.DOT11_AUTH_ALGO_80211_OPEN: return "Open";
                case DOT11_AUTH_ALGORITHM.DOT11_AUTH_ALGO_80211_SHARED_KEY: return "WEP";
                case DOT11_AUTH_ALGORITHM.DOT11_AUTH_ALGO_WPA: return "WPA";
                case DOT11_AUTH_ALGORITHM.DOT11_AUTH_ALGO_WPA_PSK: return "WPA-PSK";
                case DOT11_AUTH_ALGORITHM.DOT11_AUTH_ALGO_RSNA: return "WPA2-Enterprise";
                case DOT11_AUTH_ALGORITHM.DOT11_AUTH_ALGO_RSNA_PSK: return "WPA2-Personal";
                case DOT11_AUTH_ALGORITHM.DOT11_AUTH_ALGO_WPA3: return "WPA3-Enterprise";
                case DOT11_AUTH_ALGORITHM.DOT11_AUTH_ALGO_WPA3_SAE: return "WPA3-Personal";
                default: return auth.ToString();
            }
        }

        [DllImport("wlanapi.dll")]
        private static extern uint WlanOpenHandle(uint dwClientVersion, IntPtr pReserved, out uint pdwNegotiatedVersion, out IntPtr phClientHandle);

        [DllImport("wlanapi.dll")]
        private static extern uint WlanCloseHandle(IntPtr hClientHandle, IntPtr pReserved);

        [DllImport("wlanapi.dll")]
        private static extern uint WlanEnumInterfaces(IntPtr hClientHandle, IntPtr pReserved, out IntPtr ppInterfaceList);

        [DllImport("wlanapi.dll")]
        private static extern uint WlanScan(IntPtr hClientHandle, ref Guid pInterfaceGuid, IntPtr pDot11Ssid, IntPtr pIeData, IntPtr pReserved);

        [DllImport("wlanapi.dll")]
        private static extern uint WlanGetNetworkBssList(
            IntPtr hClientHandle,
            ref Guid pInterfaceGuid,
            IntPtr pDot11Ssid,
            DOT11_BSS_TYPE dot11BssType,
            [MarshalAs(UnmanagedType.Bool)] bool bSecurityEnabled,
            IntPtr pReserved,
            out IntPtr ppWlanBssList);

        [DllImport("wlanapi.dll")]
        private static extern uint WlanGetAvailableNetworkList(
            IntPtr hClientHandle,
            ref Guid pInterfaceGuid,
            uint dwFlags,
            IntPtr pReserved,
            out IntPtr ppAvailableNetworkList);

        [DllImport("wlanapi.dll")]
        private static extern uint WlanQueryInterface(
            IntPtr hClientHandle,
            ref Guid pInterfaceGuid,
            WLAN_INTF_OPCODE OpCode,
            IntPtr pReserved,
            out uint pdwDataSize,
            out IntPtr ppData,
            IntPtr pWlanOpcodeValueType);

        [DllImport("wlanapi.dll")]
        private static extern void WlanFreeMemory(IntPtr pMemory);

        private enum DOT11_BSS_TYPE
        {
            dot11_BSS_type_infrastructure = 1,
            dot11_BSS_type_independent = 2,
            dot11_BSS_type_any = 3
        }

        private enum WLAN_INTERFACE_STATE
        {
            wlan_interface_state_not_ready = 0,
            wlan_interface_state_connected = 1,
            wlan_interface_state_ad_hoc_network_formed = 2,
            wlan_interface_state_disconnecting = 3,
            wlan_interface_state_disconnected = 4,
            wlan_interface_state_associating = 5,
            wlan_interface_state_discovering = 6,
            wlan_interface_state_authenticating = 7
        }

        private enum WLAN_INTF_OPCODE
        {
            wlan_intf_opcode_current_connection = 7
        }

        private enum DOT11_AUTH_ALGORITHM : uint
        {
            DOT11_AUTH_ALGO_80211_OPEN = 1,
            DOT11_AUTH_ALGO_80211_SHARED_KEY = 2,
            DOT11_AUTH_ALGO_WPA = 3,
            DOT11_AUTH_ALGO_WPA_PSK = 4,
            DOT11_AUTH_ALGO_WPA_NONE = 5,
            DOT11_AUTH_ALGO_RSNA = 6,
            DOT11_AUTH_ALGO_RSNA_PSK = 7,
            DOT11_AUTH_ALGO_WPA3 = 8,
            DOT11_AUTH_ALGO_WPA3_SAE = 9
        }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        private struct WLAN_INTERFACE_INFO
        {
            public Guid InterfaceGuid;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 256)]
            public string strInterfaceDescription;
            public WLAN_INTERFACE_STATE isState;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct DOT11_SSID
        {
            public uint uSSIDLength;
            [MarshalAs(UnmanagedType.ByValArray, SizeConst = 32)]
            public byte[] ucSSID;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct WLAN_RATE_SET
        {
            public uint uRateSetLength;
            [MarshalAs(UnmanagedType.ByValArray, SizeConst = 126)]
            public ushort[] usRateSet;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct WLAN_BSS_ENTRY
        {
            public DOT11_SSID dot11Ssid;
            public uint uPhyId;
            [MarshalAs(UnmanagedType.ByValArray, SizeConst = 6)]
            public byte[] dot11Bssid;
            public DOT11_BSS_TYPE dot11BssType;
            public uint dot11BssPhyType;
            public int lRssi;
            public uint uLinkQuality;
            [MarshalAs(UnmanagedType.Bool)]
            public bool bInRegDomain;
            public ushort usBeaconPeriod;
            public ulong ullTimestamp;
            public ulong ullHostTimestamp;
            public ushort usCapabilityInformation;
            public uint ulChCenterFrequency;
            public WLAN_RATE_SET wlanRateSet;
            public uint ulIeOffset;
            public uint ulIeSize;
        }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        private struct WLAN_AVAILABLE_NETWORK
        {
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 256)]
            public string strProfileName;
            public DOT11_SSID dot11Ssid;
            public DOT11_BSS_TYPE dot11BssType;
            public uint uNumberOfBssids;
            [MarshalAs(UnmanagedType.Bool)]
            public bool bNetworkConnectable;
            public uint wlanNotConnectableReason;
            public uint uNumberOfPhyTypes;
            [MarshalAs(UnmanagedType.ByValArray, SizeConst = 8)]
            public uint[] dot11PhyTypes;
            [MarshalAs(UnmanagedType.Bool)]
            public bool bMorePhyTypes;
            public uint wlanSignalQuality;
            [MarshalAs(UnmanagedType.Bool)]
            public bool bSecurityEnabled;
            public DOT11_AUTH_ALGORITHM dot11DefaultAuthAlgorithm;
            public uint dot11DefaultCipherAlgorithm;
            public uint dwFlags;
            public uint dwReserved;
        }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        private struct WLAN_ASSOCIATION_ATTRIBUTES
        {
            public DOT11_SSID dot11Ssid;
            public DOT11_BSS_TYPE dot11BssType;
            [MarshalAs(UnmanagedType.ByValArray, SizeConst = 6)]
            public byte[] dot11Bssid;
            public uint dot11PhyType;
            public uint uDot11PhyIndex;
            public uint wlanSignalQuality;
            public uint ulRxRate;
            public uint ulTxRate;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct WLAN_SECURITY_ATTRIBUTES
        {
            [MarshalAs(UnmanagedType.Bool)]
            public bool bSecurityEnabled;
            [MarshalAs(UnmanagedType.Bool)]
            public bool bOneXEnabled;
            public DOT11_AUTH_ALGORITHM dot11AuthAlgorithm;
            public uint dot11CipherAlgorithm;
        }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        private struct WLAN_CONNECTION_ATTRIBUTES
        {
            public WLAN_INTERFACE_STATE isState;
            public uint wlanConnectionMode;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 256)]
            public string strProfileName;
            public WLAN_ASSOCIATION_ATTRIBUTES wlanAssociationAttributes;
            public WLAN_SECURITY_ATTRIBUTES wlanSecurityAttributes;
        }
    }
}
