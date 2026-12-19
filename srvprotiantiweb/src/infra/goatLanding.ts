/** Remove the pre-rendered GOAT home shell once the real app can paint. */
export function hideStaticGoatLanding() {
  document.getElementById("goat-landing")?.remove();
}
