<template>
  <!-- The mark: one koi turning in a small round pond, seen from above. -->
  <svg class="koi-mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <circle cx="16" cy="16" r="15" class="koi-mark-water" />
    <path
      class="koi-mark-body"
      d="M21.6 7.4c-3.6-1.5-8.6.4-10.4 4.6-1.3 3.1-.4 6.3 1.4 8.6l-2.9 4.2 4.9-1.7 1.8 4.4.6-5.2c3-1.1 5.4-3.5 6.3-6.7 1-3.4.2-6.9-1.7-8.2z"
    />
    <path class="koi-mark-patch" d="M20.9 8.6c-2.2-.7-5 .2-6.3 2.3 1.6.3 3.3 1.3 4.1 2.9 1.6-1.2 2.7-3.1 2.2-5.2z" />
    <path class="koi-mark-patch" d="M14.3 17.4c.4 1.3 1.5 2.4 2.9 2.7-.9.9-2.1 1.3-3.2 1.2-.6-1.2-.4-2.8.3-3.9z" />
  </svg>
</template>

<style scoped>
.koi-mark {
  width: 1.9rem;
  height: 1.9rem;
  flex: none;
}

.koi-mark-water {
  fill: var(--water-mid);
}

.koi-mark-body {
  fill: var(--fish-white);
}

.koi-mark-patch {
  fill: var(--fish-red);
}
</style>
