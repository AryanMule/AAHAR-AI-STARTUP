import React, { useEffect } from "react";
import "./Insights.css";

const FEATURES = [
  {
    title: "AI Food Scanner",
    description:
      "Scan any food label or upload an image for instant AI analysis.",
    icon: "/assets/icons/scanner.png",
    color: "#3B82F6",
  },
  {
    title: "Ingredient Analysis",
    description:
      "Deep dive into ingredients, additives, preservatives and nutritional values.",
    icon: "/assets/icons/analysis.png",
    color: "#A855F7",
  },
  {
    title: "Allergen Detection",
    description:
      "Detect hidden allergens and receive instant safety warnings before consuming.",
    icon: "/assets/icons/detection.png",
    color: "#22C55E",
  },
  {
    title: "Health Score",
    description:
      "Receive an AI-generated food safety score based on ingredients and nutrition.",
    icon: "/assets/icons/score.png",
    color: "#14B8A6",
  },
];

const Insights = () => {
  useEffect(() => {
    const elements = document.querySelectorAll("[data-animate]");

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;

          entry.target.classList.add("visible");

          // Animate only once
          observer.unobserve(entry.target);
        });
      },
      {
        threshold: 0.15,
        rootMargin: "0px 0px -80px 0px",
      },
    );

    elements.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, []);

  return (
    <section className="insights-section" id="features">
      {/* Background Overlay */}
      <div className="insights-overlay"></div>

      {/* Header */}

      <div className="insights-header">
        <div className="section-badge" data-animate="fade-up">
          <span className="badge-dot"></span>
          Powerful AI Features
        </div>

        <h2 data-animate="fade-up" data-delay="100">
          Built for smarter
          <br />
          food safety <span>insights</span>
        </h2>

        <p data-animate="fade-up" data-delay="100">
          Everything you need to make informed food choices
          <br />
          with confidence.
        </p>
      </div>

      {/* Cards */}

      <div className="insights-grid" data-animate="fade-up" data-delay="300">
        {FEATURES.map((item, index) => (
          <div className="feature-card" key={index}>
            <div
              className="feature-icon"
              style={{
                background: `${item.color}20`,
              }}
            >
              <img
                src={item.icon}
                alt={item.title}
                style={{
                  filter: "brightness(0) saturate(100%)",
                }}
              />
            </div>

            <h3>{item.title}</h3>

            <p>{item.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
};

export default Insights;
