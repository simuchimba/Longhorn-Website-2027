import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowLeft } from "lucide-react";
import { ApplyForm } from "../components/apply-form";
import { longDate } from "../components/blocks";
import { Html } from "../components/smart-link";
import type { JobPage } from "../lib/cms";
import { getJob } from "../lib/cms.functions";
import { pageHead } from "../lib/site";

/** Lets Google show the role in its job search. */
function jobListing(job: JobPage) {
  const listing = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: job.description,
    datePosted: job.posted,
    ...(job.closes && { validThrough: `${job.closes}T23:59:59+02:00` }),
    employmentType: job.kind_code,
    hiringOrganization: {
      "@type": "Organization",
      name: "Longhorn Associates",
      sameAs: "https://longhorn-associates.com",
    },
    jobLocation: {
      "@type": "Place",
      address: { "@type": "PostalAddress", addressLocality: job.location, addressCountry: "ZM" },
    },
    directApply: true,
  };
  // "<" is escaped so text typed in the dashboard can never end the script early.
  return JSON.stringify(listing).replaceAll("<", "\\u003c");
}

export const Route = createFileRoute("/careers/$slug")({
  loader: ({ params }) => getJob({ data: params.slug }),
  head: ({ loaderData: job }) =>
    job
      ? {
          ...pageHead(`${job.title}, ${job.location}`, job.summary),
          scripts: job.open ? [{ type: "application/ld+json", children: jobListing(job) }] : [],
        }
      : {},
  component: Job,
});

function Job() {
  const job = Route.useLoaderData();
  const facts = [
    ["Team", job.department],
    ["Location", job.location],
    ["Type", job.kind],
    ["Pay", job.pay],
    ["Apply by", job.closes && longDate(job.closes)],
  ].filter(([, value]) => value);
  return (
    <>
      <header className="job-intro site-width">
        <Link to="/careers" className="text-link">
          <ArrowLeft size={16} /> All open roles
        </Link>
        <h1>{job.title}</h1>
        <p>{job.summary}</p>
        <dl>
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {job.open ? (
          <a href="#apply" className="button">
            Apply for this role <ArrowDown size={17} />
          </a>
        ) : (
          <p role="status">Applications for this role have closed.</p>
        )}
      </header>
      <section className="section site-width">
        <Html html={job.description} className="prose rich-text" />
      </section>
      {job.open && <ApplyForm job={job.slug} title={job.title} />}
    </>
  );
}
