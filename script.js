// Keep the footer year current.
document.querySelectorAll("[data-year]").forEach((el) => {
  el.textContent = String(new Date().getFullYear());
});

// Mark the nav link for the section currently in view.
const links = new Map(
  [...document.querySelectorAll(".site-nav__links a")].map((a) => [a.hash.slice(1), a])
);

if ("IntersectionObserver" in window && links.size) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((a) => a.removeAttribute("aria-current"));
        links.get(entry.target.id)?.setAttribute("aria-current", "true");
      });
    },
    { rootMargin: "-40% 0px -55% 0px" }
  );
  links.forEach((_, id) => {
    const section = document.getElementById(id);
    if (section) observer.observe(section);
  });
}

// Mobile menu: toggle, close on link choice, Escape, or tap outside.
const nav = document.querySelector(".site-nav");
const toggle = document.querySelector(".site-nav__toggle");
if (nav && toggle) {
  const setOpen = (open) => {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  };
  // Keyboard activation is handled here rather than left to the browser's
  // built-in button behaviour, which can drop the synthesized click under
  // rapid input. Like a native button, Enter toggles on press and Space on
  // release. If a browser still fires its own click for that key, the guard
  // ignores it, so one key press is always exactly one toggle.
  let keyToggled = false;
  const toggleFromKey = () => {
    setOpen(!nav.classList.contains("is-open"));
    keyToggled = true;
    setTimeout(() => {
      keyToggled = false;
    });
  };
  toggle.addEventListener("click", () => {
    if (keyToggled) return;
    setOpen(!nav.classList.contains("is-open"));
  });
  toggle.addEventListener("keydown", (e) => {
    if (e.key === " ") e.preventDefault();
    if (e.key === "Enter" && !e.repeat) {
      e.preventDefault();
      toggleFromKey();
    }
  });
  toggle.addEventListener("keyup", (e) => {
    if (e.key !== " ") return;
    e.preventDefault();
    toggleFromKey();
  });
  nav.querySelectorAll(".site-nav__links a").forEach((a) =>
    a.addEventListener("click", () => setOpen(false))
  );
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("is-open")) {
      setOpen(false);
      toggle.focus();
    }
  });
  document.addEventListener("click", (e) => {
    if (!nav.contains(e.target)) setOpen(false);
  });
  // Non-modal disclosure: tabbing out of the header closes it rather than
  // leaving an open panel over content that now has focus.
  nav.addEventListener("focusout", (e) => {
    if (e.relatedTarget && !nav.contains(e.relatedTarget)) setOpen(false);
  });
  // Crossing to the desktop layout resets the menu so it never reopens stale.
  const desktop = window.matchMedia("(min-width: 30.0625rem)");
  desktop.addEventListener("change", () => setOpen(false));
}

// Prepare a message in the visitor's email app.
const contactForm = document.querySelector("#contactForm");
if (contactForm) {
  const status = document.querySelector("#formStatus");
  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const fields = contactForm.elements;
    const name = fields.name.value.trim();
    const email = fields.email.value.trim();
    const message = fields.message.value.trim();

    if (!name || !email || message.length < 10) {
      status.textContent = "Enter your name, email address, and a message of at least 10 characters.";
      const invalidField = !name ? fields.name : !email ? fields.email : fields.message;
      invalidField.focus();
      return;
    }

    const subject = encodeURIComponent(`Portfolio Contact: Message from ${name}`);
    const body = encodeURIComponent(`Hello Kevin,\n\n${message}\n\n${name}\n${email}`);
    status.textContent = "Opening your email app. You can also use the email link above.";
    window.location.href = `mailto:kevinngo2002@gmail.com?subject=${subject}&body=${body}`;
  });
  contactForm.addEventListener("input", () => { status.textContent = ""; });
}
