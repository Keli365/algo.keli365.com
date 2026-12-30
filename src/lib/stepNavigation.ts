/** Keyboard navigation for the step slider; null means the key is unrelated. */
export function seekIndexFromKey(key: string, stepIndex: number, maxIndex: number): number | null {
  const max = Math.max(0, maxIndex);
  switch (key) {
    case 'ArrowLeft':
    case 'ArrowDown':
      return Math.max(0, stepIndex - 1);
    case 'ArrowRight':
    case 'ArrowUp':
      return Math.min(max, stepIndex + 1);
    case 'Home':
      return 0;
    case 'End':
      return max;
    default:
      return null;
  }
}
