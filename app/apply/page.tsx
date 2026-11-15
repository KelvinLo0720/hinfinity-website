import Link from "next/link";
import { Localized } from "@/components/i18n";

export const metadata = { title: "H Infinity Cohort 02｜申請已截止" };

export default function ApplyPage() {
  return (
    <>
      <section className="apply-hero">
        <div className="shell">
          <span className="eyebrow" style={{ color: "var(--yellow)" }}>H INFINITY COHORT 02 / APPLICATIONS CLOSED</span>
          <Localized as="h1" zh={<>今屆申請<br />現已結束。</>} en={<>Applications for<br />Cohort 02 are now closed.</>} />
          <Localized as="p" zh="多謝每一位提交申請嘅朋友。團隊現正陸續進行審閱及甄選，成功入圍下一階段或不獲取錄的申請者，均會陸續收到通知。" en="Thank you to everyone who submitted an application. Our team is now reviewing all submissions. Applicants who are shortlisted for the next stage, as well as those who are not selected, will be notified progressively." />
        </div>
      </section>
      <section>
        <div className="apply-panel motion-card">
          <span className="eyebrow">APPLICATION STATUS</span>
          <Localized as="h2" zh="H Infinity Cohort 02 申請已於 14 Nov 2026 截止。" en="Applications for H Infinity Cohort 02 closed on 14 Nov 2026." />
          <Localized as="p" zh="如你已成功提交申請，毋須再次提交。請留意你於申請時提供嘅電話、WhatsApp 及電郵；成功入圍下一階段或不獲取錄的申請者，均會陸續收到通知。" en="If you have already submitted your application successfully, there is no need to submit again. Please keep an eye on the phone number, WhatsApp and email provided in your application. Applicants who are shortlisted for the next stage, as well as those who are not selected, will be notified progressively." />
          <div className="button-row" style={{ marginTop: 28 }}>
            <Link className="button button-primary" href="/h-infinity"><Localized zh="了解 H Infinity →" en="Explore H Infinity →" /></Link>
            <Link className="button" href="/projects/cohort-01"><Localized zh="睇第一屆項目" en="Explore Cohort 01" /></Link>
          </div>
          <hr style={{ border: 0, borderTop: "1px solid var(--line)", margin: "30px 0" }} />
          <Localized as="p" zh={<>如對已提交申請有任何查詢，請電郵至 <a href="mailto:info@hinfinityhk.com">info@hinfinityhk.com</a>，並附上你的申請參考編號。</>} en={<>For enquiries about an application already submitted, email <a href="mailto:info@hinfinityhk.com">info@hinfinityhk.com</a> and include your application reference number.</>} />
        </div>
      </section>
    </>
  );
}
