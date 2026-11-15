import Link from "next/link";
import { Localized } from "@/components/i18n";

export function ApplicationClosedNotice() {
  return (
    <section className="application-shell">
      <div className="shell">
        <div className="application-card motion-card">
          <span className="eyebrow">APPLICATIONS CLOSED</span>
          <Localized as="h1" zh="今屆申請現已結束。" en="Applications for Cohort 02 are now closed." />
          <Localized as="p" zh="H Infinity Cohort 02 申請已於 14 Nov 2026 截止。如你已成功提交申請，毋須再次提交。成功入圍下一階段或不獲取錄的申請者，均會陸續收到通知。" en="Applications for H Infinity Cohort 02 closed on 14 Nov 2026. If you have already submitted successfully, there is no need to submit again. Applicants who are shortlisted for the next stage, as well as those who are not selected, will be notified progressively." />
          <Localized as="p" zh="請留意你於申請時提供嘅電話、WhatsApp 及電郵。" en="Please keep an eye on the phone number, WhatsApp and email provided in your application." />
          <div className="button-row" style={{ marginTop: 28 }}>
            <Link className="button button-primary" href="/h-infinity">
              <Localized zh="了解 H Infinity →" en="Explore H Infinity →" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
