<template>
  <div class="min-h-screen relative">
    <!-- Background effects -->
    <div class="fixed inset-0 pointer-events-none z-0">
      <div class="absolute inset-0 dot-grid opacity-30" />
      <div
        class="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[600px] rounded-full"
        style="
          background: radial-gradient(
            ellipse,
            rgba(0, 136, 255, 0.06) 0%,
            transparent 70%
          );
        "
      />
      <div
        class="absolute bottom-0 right-0 w-[500px] h-[500px] rounded-full"
        style="
          background: radial-gradient(
            ellipse,
            rgba(139, 92, 246, 0.04) 0%,
            transparent 70%
          );
        "
      />
    </div>

    <NuxtPage />
  </div>
</template>
