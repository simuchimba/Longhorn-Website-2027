import { useLocation } from "@tanstack/react-router";
import { ArrowUpRight, CircleCheck } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { sendEnquiry } from "../lib/cms.functions";
import { useSite } from "./site-shell";

const problems = {
  busy: "You’ve sent several messages already. Please wait an hour, or phone us.",
  closed: "This form is closed at the moment. Please phone us.",
  unavailable: "Your message couldn’t be sent. Please try again, or contact us directly.",
};

export function EnquiryForm({
  heading,
  text,
  topics,
}: {
  heading: string;
  text: string;
  topics: string[];
}) {
  const { phone, email, forms_open } = useSite();
  const page = useLocation({ select: (l) => l.pathname });
  const [state, setState] = useState<"ready" | "sending" | "sent">("ready");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState("");
  const form = useRef<HTMLFormElement>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "");
    setState("sending");
    setErrors({});
    setProblem("");
    const result = await sendEnquiry({
      data: {
        name: value("name"),
        email: value("email"),
        phone: value("phone"),
        topic: value("topic"),
        message: value("message"),
        website: value("website"),
        page,
      },
    }).catch(() => ({ ok: false as const, problem: "unavailable" as const, errors: undefined }));
    if (result.ok) return setState("sent");
    setState("ready");
    if (result.errors) {
      setErrors(result.errors);
      const first = Object.keys(result.errors)[0];
      form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    } else setProblem(problems[result.problem ?? "unavailable"]);
  }
  const field = (name: string) => ({
    id: `enquiry-${name}`,
    name,
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `error-${name}` : undefined,
  });
  const error = (name: string) =>
    errors[name] && (
      <p className="field-error" id={`error-${name}`}>
        {errors[name]}
      </p>
    );

  return (
    <section className="section site-width enquiry">
      <div>
        <h2>{heading}</h2>
        {text && <p>{text}</p>}
        <p>
          <a href={`tel:${phone.replaceAll(" ", "")}`}>{phone}</a>
          <a href={`mailto:${email}`}>{email}</a>
        </p>
      </div>
      {!forms_open ? (
        <div className="enquiry-sent">
          <h3>Write to us by email.</h3>
          <p>Tell us your name, phone number and how we can help, and our team will reply.</p>
          <a className="button" href={`mailto:${email}?subject=Website%20enquiry`}>
            Email {email} <ArrowUpRight size={17} />
          </a>
        </div>
      ) : state === "sent" ? (
        <div className="enquiry-sent" role="status">
          <CircleCheck size={34} />
          <h3>Thank you. We have your message.</h3>
          <p>Our team will reply using the details you gave us.</p>
          <button type="button" className="text-link" onClick={() => setState("ready")}>
            Send another message
          </button>
        </div>
      ) : (
        <form ref={form} onSubmit={submit} noValidate>
          {topics.length > 0 && (
            <div className="full">
              <label htmlFor="enquiry-topic">What is it about?</label>
              <select {...field("topic")}>
                {topics.map((topic) => (
                  <option key={topic}>{topic}</option>
                ))}
              </select>
            </div>
          )}
          <div className="full">
            <label htmlFor="enquiry-name">Your name</label>
            <input {...field("name")} autoComplete="name" maxLength={120} />
            {error("name")}
          </div>
          <div>
            <label htmlFor="enquiry-email">Email</label>
            <input {...field("email")} type="email" autoComplete="email" maxLength={254} />
            {error("email")}
          </div>
          <div>
            <label htmlFor="enquiry-phone">Phone</label>
            <input {...field("phone")} type="tel" autoComplete="tel" maxLength={40} />
          </div>
          <div className="full">
            <label htmlFor="enquiry-message">Your message</label>
            <textarea {...field("message")} rows={5} maxLength={3000} />
            {error("message")}
          </div>
          <div className="trap" aria-hidden="true">
            <label htmlFor="enquiry-website">Leave this empty</label>
            <input id="enquiry-website" name="website" tabIndex={-1} autoComplete="off" />
          </div>
          <div className="full">
            {problem && (
              <p className="field-error" role="alert">
                {problem}
              </p>
            )}
            <button className="button" disabled={state === "sending"}>
              {state === "sending" ? "Sending" : "Send message"} <ArrowUpRight size={17} />
            </button>
            <p className="form-note">Please don’t include passwords, ID numbers or bank details.</p>
          </div>
        </form>
      )}
    </section>
  );
}
