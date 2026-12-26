const text = "SKILL-TO-SERVICE WORKFLOW • AI AGENT • HUMAN APPROVAL •";
const repeats = [0, 1, 2, 3];

export default function Marquee() {
    return (
        <div className="marquee" role="region" aria-label="Kata kunci SkillBridge">
            <div className="marquee-track">
                {[0, 1].map((group) => (
                    <div className="marquee-group" key={group} aria-hidden={group === 1 ? "true" : undefined}>
                        {repeats.map((i) => (
                            <span className="marquee-item" key={i}>
                                {text}
                            </span>
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
}
