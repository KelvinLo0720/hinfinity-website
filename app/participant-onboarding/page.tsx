import type { Metadata } from "next";
import { ParticipantOnboardingForm } from "./participant-onboarding-form";
export const metadata: Metadata = {
 title:"Cohort 02｜參加者資料及攝錄同意書",
 robots:{index:false,follow:false},
 referrer:"no-referrer"
};
export default function ParticipantOnboardingPage(){
 return <ParticipantOnboardingForm/>;
}
