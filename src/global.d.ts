export {};

declare global {
  interface Window {
    __scrollTarget: number;
    __scrollProgress: number;
    __scrollVelocity: number;
  }
}
