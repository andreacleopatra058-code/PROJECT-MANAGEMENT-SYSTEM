/** @param {number} [ms=300] */
export async function mockDelay(ms = 300) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}
