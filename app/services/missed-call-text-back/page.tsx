import type { Metadata } from "next";
import { ServicePage } from "@/components/ServicePage";
import { getService, serviceHref } from "@/lib/services";

const service = getService("missed-call-text-back");

export const metadata: Metadata = {
  title: service.title,
  description: service.description,
  alternates: { canonical: `https://ironandinksystems.com${serviceHref(service.slug)}` },
};

export default function Page() {
  return <ServicePage service={service} />;
}
