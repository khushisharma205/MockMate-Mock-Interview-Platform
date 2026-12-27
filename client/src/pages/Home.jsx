import React from 'react';
import { Link } from 'react-router';

function HeroSection() {
  return (
    <section className="home-hero" id="intro">
      <div className="home-hero-content">
        <p className="eyebrow">Your next opportunity starts here</p>
        <h1>Practice today. Feel ready tomorrow.</h1>
        <p className="home-hero-text">
          Build interview confidence with focused practice, useful feedback, and
          a place to track your progress.
        </p>
        <div className="home-actions">
          <Link className="primary-button" to="/register">Create your account</Link>
          <Link className="secondary-button" to="/login">Log in</Link>
        </div>
        <p className="home-note">Clear practice. Honest, rule-based feedback.</p>
      </div>

      <div className="home-visual" aria-hidden="true">
        <div className="visual-orbit orbit-one" />
        <div className="visual-orbit orbit-two" />
        <div className="visual-card">
          <span className="visual-label">Your next interview</span>
          <strong>One question at a time</strong>
          <div className="visual-progress"><span /></div>
          <span className="visual-caption">Practice at your own pace</span>
        </div>
        <div className="visual-tag">Small steps. Strong answers.</div>
      </div>
    </section>
  );
}

function AboutSection() {
  return (
    <section className="home-section home-about" id="about">
      <p className="eyebrow">About MockMate</p>
      <h2>Interview practice that feels approachable.</h2>
      <p>
        MockMate helps you prepare by turning interview practice into a clear,
        repeatable routine. Choose a role, answer questions, review expected
        answers, and use your history to see how you are progressing.
      </p>
    </section>
  );
}

function FeaturesSection() {
  const features = [
    {
      number: '01',
      title: 'Focused practice',
      description: 'Choose a role, topic, difficulty, and question count.'
    },
    {
      number: '02',
      title: 'Helpful review',
      description: 'Compare your answer with expected concepts and practical tips.'
    },
    {
      number: '03',
      title: 'Progress history',
      description: 'Review completed interviews and follow your scores over time.'
    }
  ];

  return (
    <section className="home-section" id="features">
      <div className="home-section-heading">
        <p className="eyebrow">Features</p>
        <h2>A little structure goes a long way.</h2>
      </div>
      <div className="home-feature-grid">
        {features.map((feature) => (
          <article className="home-feature-card" key={feature.number}>
            <span>{feature.number}</span>
            <h3>{feature.title}</h3>
            <p>{feature.description}</p>
          </article>
        ))}
      </div>
      <p className="home-disclaimer">
        Practice scores use simple keyword matching. They are rule-based, not AI-generated.
      </p>
    </section>
  );
}

function SelfPracticeSection() {
  return (
    <section className="home-section home-practice-section" id="self-practice">
      <div className="home-option-card practice-option">
        <div>
          <p className="eyebrow">Self practice</p>
          <h2>Prepare on your schedule.</h2>
          <p>
            Work through role-based questions with a timer, then review your
            answers and feedback when you finish.
          </p>
        </div>
        <Link className="primary-button" to="/practice/setup">Set up practice</Link>
      </div>
    </section>
  );
}

function LiveInterviewSection() {
  return (
    <section className="home-section home-live-section" id="live-interview">
      <div className="home-option-card live-option">
        <div>
          <p className="eyebrow">Live interview</p>
          <h2>Request a one-on-one mock interview.</h2>
          <p>
            Send a booking request to Khushi Kumari — Mock Interviewer and
            follow its status from your account. No payment is collected here.
          </p>
        </div>
        <Link className="primary-button" to="/booking">Request a booking</Link>
      </div>
    </section>
  );
}

function ContactSection() {
  return (
    <section className="home-section" id="contact">
      <div className="home-contact-card">
        <div>
          <p className="eyebrow">Contact</p>
          <h2>Have a live interview question?</h2>
          <p>
            Sign in to send a booking request and check its status from your
            MockMate account.
          </p>
        </div>
        <Link className="primary-button" to="/booking">Go to booking</Link>
      </div>
    </section>
  );
}

function Home() {
  return (
    <main className="home-page">
      <HeroSection />
      <AboutSection />
      <FeaturesSection />
      <SelfPracticeSection />
      <LiveInterviewSection />
      <ContactSection />
    </main>
  );
}

export default Home;
