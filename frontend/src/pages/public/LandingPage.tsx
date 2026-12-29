import AboutTabs from "../../components/landing/AboutTabs";
import CallToAction from "../../components/landing/CallToAction";
import Features from "../../components/landing/Features";
import Footer from "../../components/landing/Footer";
import Hero from "../../components/landing/Hero";
import Marquee from "../../components/landing/Marquee";
import Navbar from "../../components/landing/Navbar";
import SkillsHub from "../../components/landing/SkillsHub";
import Team from "../../components/landing/Team";
import VisionMission from "../../components/landing/VisionMission";
import Workflow from "../../components/landing/Workflow";

export default function LandingPage() {
    return (
        <>
            <a className="skip-link" href="#konten">
                Lewati ke konten utama
            </a>
            <Navbar />
            <main id="konten">
                <Hero />
                <Marquee />
                <AboutTabs />
                <VisionMission />
                <Team />
                <Workflow />
                <SkillsHub />
                <Features />
                <CallToAction />
            </main>
            <Footer />
        </>
    );
}
