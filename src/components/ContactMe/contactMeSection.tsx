import React from "react";
import WebSection from "@/elements/WebSection";
import { trackClick } from "@/util/analytics";
import ContactForm from "./ContactForm";
import HiringLinks from "@/components/Site/HiringLinks";
import { m } from "framer-motion";

const ContactMeSection = React.forwardRef<HTMLDivElement>((_, ref) => (
  <div ref={ref}>
    <div>
      <WebSection id="contact" className="relative overflow-hidden portfolio-contact">
        <m.div className="relative z-10 portfolio-contact-content">
          <m.div className="portfolio-contact-layout" initial={false}>
            <div className="portfolio-contact-intro">
              <div className="portfolio-contact-heading">
                <h2>Let&apos;s talk engineering.</h2>
                <p className="portfolio-contact-invitation">Hiring for backend or infrastructure work? Let’s talk about your team and the systems you’re building.</p>
              </div>
            </div>
            <div className="mt-24 grid gap-16 laptop:grid-cols-3 tablet:grid-cols-3 mobile-l:grid-cols-1 portfolio-contact-grid">
              <div className="col-span-2">
                <ContactForm submitLabel="Send message" />
              </div>
              <div className="w-full contact__infos portfolio-contact-info">
                <h5 className="text-white font-blocky uppercase text-base leading-[7.2rem] tracking-[0.25rem] font-bold my-0">
                  Email
                </h5>
                <a
                  className=""
                  href="mailto:nirmalhk7@gmail.com"
                  data-analytics-skip-global="true"
                  onClick={() => trackClick("email", "contact_link")}
                >
                  nirmalhk7@gmail.com
                </a>
                <HiringLinks showEmail={false} />
              </div>
            </div>
          </m.div>
        </m.div>
      </WebSection>
    </div>
  </div>
));

ContactMeSection.displayName = "ContactMeSection";
export default ContactMeSection;
