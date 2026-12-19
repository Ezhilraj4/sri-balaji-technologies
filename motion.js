if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const reveal = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -24px 0px", threshold: 0.12 });

  for (const section of document.querySelectorAll(".scroll-in")) {
    if (section.getBoundingClientRect().top > window.innerHeight) reveal.observe(section);
  }
}
