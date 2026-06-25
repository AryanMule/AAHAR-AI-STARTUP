import ScrollReveal from "../component/ScrollReveal.jsx";

export default function FoodSafetySection() {
  return (
    <section className="food-section">
      <div className="bg-glow" />

      <div className="content-wrapper">
        <h2 className="title" data-animate="fade-up">
          Food Safety,
          <br />{" "}
          <span data-animate="fade-up" data-delay="100">
            Reimagined
          </span>
        </h2>

        <p className="subtitle">
          AI-powered intelligence that understands what's inside your food.
        </p>

        <div className="text-block">
          <ScrollReveal
            baseOpacity={0.1}
            enableBlur
            baseRotation={0}
            blurStrength={4}
          >
            An AI system that scans packaged food, analyzes ingredients in real
            time, and detects hidden allergens using personalized profiles. It
            simplifies complex labels into clear safety results—safe, caution,
            or unsafe—while explaining every risk.
          </ScrollReveal>
        </div>

        <div className="chips">
          <span>Barcode Intelligence</span>
          <span>AI Ingredient Parsing</span>
          <span>Personalized Profiles</span>
          <span>Real-time Risk Detection</span>
        </div>
      </div>
    </section>
  );
}
