import AboutTabs from "./components/AboutTabs";
import CallToAction from "./components/CallToAction";
import Features from "./components/Features";
import Footer from "./components/Footer";
import Hero from "./components/Hero";
import Marquee from "./components/Marquee";
import Navbar from "./components/Navbar";
import SkillsHub from "./components/SkillsHub";
import Team from "./components/Team";
import VisionMission from "./components/VisionMission";
import Workflow from "./components/Workflow";

export default function App() {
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
