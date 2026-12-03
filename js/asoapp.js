document.addEventListener("DOMContentLoaded", () => {
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (window.AOS) {
    AOS.init({
      duration: 800,
      once: true,
      disable: reduceMotion
    });
  }

  // Do not autoplay the decorative hero video for visitors who asked for reduced motion.
  if (reduceMotion) {
    document.querySelectorAll("video[autoplay]").forEach((v) => {
      v.removeAttribute("autoplay");
      v.pause();
    });
  }
});
