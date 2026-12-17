// Create a stable React ref so typing and progress updates never replay the entrance.
export function entrance(selector: string) {
  return function onMount(section: HTMLElement) {
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    if (!motion.matches) return;

    const start = performance.now();
    let timeline: gsap.core.Timeline | undefined;
    let cancelled = false;
    function stop() {
      cancelled = true;
      timeline?.revert();
    }
    motion.addEventListener("change", stop, { once: true });
    void import("gsap").then(({ gsap }) => {
      // Skip a late entrance if the view has already settled.
      if (cancelled || performance.now() - start > 200) return;
      const parts = section.querySelectorAll(selector);
      timeline = gsap.timeline().from(parts, {
        y: 8,
        opacity: 0.65,
        duration: 0.36,
        stagger: 0.055,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    }, () => {
      // The view remains usable when the optional animation chunk is unavailable.
    });
    return () => {
      motion.removeEventListener("change", stop);
      stop();
    };
  };
}
