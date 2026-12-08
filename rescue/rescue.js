// App review intake: checks the form, then opens a pre-filled email in the visitor's own email app.
// Nothing is sent to or stored by this site.
const TO = "kevinngo2002@gmail.com";

const year = document.getElementById("year");
if (year) year.textContent = String(new Date().getFullYear());

const form = document.getElementById("intakeForm");
const status = document.getElementById("intakeStatus");

if (form && status) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const f = form.elements;

    for (const el of form.querySelectorAll("[aria-invalid]")) el.removeAttribute("aria-invalid");
    const invalid = [...form.querySelectorAll("input, select, textarea")].filter((el) => !el.checkValidity());
    if (invalid.length) {
      for (const el of invalid) el.setAttribute("aria-invalid", "true");
      status.textContent = "Please fill in the highlighted fields.";
      invalid[0].focus();
      return;
    }

    if (f.sensitive.value === "Yes") {
      status.textContent =
        "Thanks for checking. I don't take on apps that store health information or move money, so I'm not the right fit here. A specialist with compliance experience is the safer choice.";
      return;
    }

    const lines = [
      `Name: ${f.name.value.trim()}`,
      `Email: ${f.email.value.trim()}`,
      `App link: ${f.url.value.trim() || "not shared"}`,
      `Built with: ${f.platform.value}`,
      `Real users: ${f.users.value}`,
      `Payments: ${f.payments.value}`,
      `Launch date: ${f.launch.value.trim() || "not given"}`,
      "",
      "What's wrong or worrying:",
      f.problem.value.trim(),
    ];
    const subject = encodeURIComponent(`Free app check: ${f.platform.value} app`);
    const body = encodeURIComponent(lines.join("\n"));
    const url = `mailto:${TO}?subject=${subject}&body=${body}`;
    form.dataset.mailto = url; // read by tests/rescue.mjs
    window.location.href = url;
    status.textContent = "Your email app should open with the details filled in. Press send there, and I'll reply within 1 business day.";
  });

  form.addEventListener("input", () => {
    status.textContent = "";
  });
}
