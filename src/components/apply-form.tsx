import { ArrowUpRight, CircleCheck, Upload } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { sendApplication } from "../lib/cms.functions";
import { useSite } from "./site-shell";

const MAX_CV = 5 * 1024 * 1024;
const problems = {
  busy: "Several applications have come from this connection already. Please try again in an hour.",
  closed: "Applications for this role have just closed.",
  unavailable: "Your application couldn’t be sent. Please try again, or email us your CV.",
};

export function ApplyForm({ job, title }: { job: string; title: string }) {
  const { email, forms_open } = useSite();
  const [state, setState] = useState<"ready" | "sending" | "sent">("ready");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState("");
  const [file, setFile] = useState("");
  const form = useRef<HTMLFormElement>(null);

  function show(found: Record<string, string>) {
    setErrors(found);
    // Goes to the first mistake in the order people see the form.
    const fields = [...(form.current?.querySelectorAll<HTMLElement>("[name]") ?? [])];
    fields.find((el) => found[el.getAttribute("name") ?? ""])?.focus();
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    data.set("job", job);
    setProblem("");
    const cv = data.get("cv");
    if (cv instanceof File && cv.size > MAX_CV)
      return show({ cv: "Your CV must be smaller than 5 MB." });
    setErrors({});
    setState("sending");
    const result = await sendApplication({ data }).catch(() => ({
      ok: false as const,
      problem: "unavailable" as const,
      errors: undefined,
    }));
    if (result.ok) {
      setState("sent");
      document.getElementById("apply")?.scrollIntoView({ block: "center" });
      return;
    }
    setState("ready");
    if (result.errors) show(result.errors);
    else setProblem(problems[result.problem ?? "unavailable"]);
  }
  const field = (name: string) => ({
    id: `apply-${name}`,
    name,
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `apply-error-${name}` : undefined,
  });
  const error = (name: string) =>
    errors[name] && (
      <p className="field-error" id={`apply-error-${name}`}>
        {errors[name]}
      </p>
    );

  if (!forms_open)
    return (
      <section className="section site-width apply" id="apply">
        <h2>Apply for {title}</h2>
        <p>Email us your CV and a few lines about why you would like this role.</p>
        <a
          className="button"
          href={`mailto:${email}?subject=${encodeURIComponent(`Application: ${title}`)}`}
        >
          Email {email} <ArrowUpRight size={17} />
        </a>
      </section>
    );
  if (state === "sent")
    return (
      <section className="section site-width apply" id="apply">
        <div className="enquiry-sent" role="status">
          <CircleCheck size={34} />
          <h3>Thank you. We have your application.</h3>
          <p>
            Our team will read it and contact you by phone or email if you are shortlisted for{" "}
            {title}.
          </p>
        </div>
      </section>
    );
  return (
    <section className="section site-width apply" id="apply">
      <h2>Apply for {title}</h2>
      <p>It takes about three minutes. Have your CV ready.</p>
      <form ref={form} onSubmit={submit} noValidate>
        <div className="full">
          <label htmlFor="apply-name">Full name</label>
          <input {...field("name")} autoComplete="name" maxLength={120} />
          {error("name")}
        </div>
        <div>
          <label htmlFor="apply-email">Email</label>
          <input {...field("email")} type="email" autoComplete="email" maxLength={254} />
          {error("email")}
        </div>
        <div>
          <label htmlFor="apply-phone">Phone</label>
          <input {...field("phone")} type="tel" autoComplete="tel" maxLength={40} />
          {error("phone")}
        </div>
        <div>
          <label htmlFor="apply-town">
            Town or city <small>optional</small>
          </label>
          <input {...field("town")} autoComplete="address-level2" maxLength={80} />
        </div>
        <div>
          <label htmlFor="apply-current_role">
            Current or last job <small>optional</small>
          </label>
          <input {...field("current_role")} autoComplete="organization-title" maxLength={120} />
        </div>
        <div className="full">
          <label htmlFor="apply-cv">Your CV</label>
          <div className="upload">
            <Upload size={26} />
            <span>
              <strong>{file || "Choose a file or drop it here"}</strong>
              <small>PDF or Word (.docx), up to 5 MB</small>
            </span>
            <input
              {...field("cv")}
              type="file"
              accept=".pdf,.docx"
              onChange={(e) => setFile(e.target.files?.[0]?.name ?? "")}
            />
          </div>
          {error("cv")}
        </div>
        <div className="full">
          <label htmlFor="apply-letter">
            Why would you like this role? <small>optional</small>
          </label>
          <textarea {...field("letter")} rows={6} maxLength={5000} />
        </div>
        <div className="trap" aria-hidden="true">
          <label htmlFor="apply-website">Leave this empty</label>
          <input id="apply-website" name="website" tabIndex={-1} autoComplete="off" />
        </div>
        <div className="full">
          <label className="consent">
            <input {...field("consent")} type="checkbox" value="yes" />
            <span>
              I agree to Longhorn Associates keeping these details and my CV to consider me for this
              role. I can ask for them to be deleted at any time by writing to {email}.
            </span>
          </label>
          {error("consent")}
        </div>
        <div className="full">
          {problem && (
            <p className="field-error" role="alert">
              {problem}
            </p>
          )}
          <button className="button" disabled={state === "sending"}>
            {state === "sending" ? "Sending your application" : "Send application"}{" "}
            <ArrowUpRight size={17} />
          </button>
          <p className="form-note">We never ask applicants for money or bank details.</p>
        </div>
      </form>
    </section>
  );
}
