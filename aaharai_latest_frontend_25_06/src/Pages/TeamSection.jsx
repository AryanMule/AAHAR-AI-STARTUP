const TEAM_MEMBERS = [
  {
    name: "Aditya Pawar",
    role: "Project Lead & Developer",
    image: "../public/assets/imgs/aditya-profile.png",
    linkedin: "https://www.linkedin.com/in/adityapawar393/",
    shape: "bg-shape-1",
    delay: "100",
  },
  {
    name: "Diksha More",
    role: "Research & Documentation",
    image: "../public/assets/imgs/diksha-profile.png",
    linkedin: "https://www.linkedin.com/in/diksha-more-602527257/",
    shape: "bg-shape-2",
    delay: "200",
  },
  {
    name: "Ujjwal Pingle",
    role: "AI & Backend Developer",
    image: "../public/assets/imgs/ujjwal-profile.png",
    linkedin: "https://www.linkedin.com/in/ujjwal-pingle-730a69246/",
    shape: "bg-shape-3",
    delay: "300",
  },
  {
    name: "Aryan Mule",
    role: "UI/UX Developer",
    image: "../public/assets/imgs/aryan_profile.png",
    linkedin: "https://www.linkedin.com/in/aryan-mule-759428258/",
    shape: "bg-shape-4",
    delay: "400",
  },
];

export default function TeamSection() {
  return (
    <section className="team-section" id="team">
      <div className="container">
        <h2 className="section-title" data-animate="fade-up">
          Built by <br />
          <span>
            passionate <i>people.</i>
          </span>
        </h2>

        <div className="team-grid">
          {TEAM_MEMBERS.map((member) => (
            <div
              className="team-card"
              key={member.name}
              data-animate="fade-up"
              data-delay={member.delay}
            >
              <div className={`image-wrapper ${member.shape}`}>
                <img src={member.image} alt={member.name} />
              </div>
              <h3 className="member-name">{member.name}</h3>
              <p className="member-role">{member.role}</p>
              <div className="social-links">
                <a
                  href={member.linkedin}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="LinkedIn"
                >
                  <i className="fa-brands fa-linkedin-in"></i>
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
