import React from 'react';

function getChartX(index, count, width) {
  if (count === 1) return width / 2;
  const leftEdge = 40;
  const rightEdge = width - 24;
  return leftEdge + (index * (rightEdge - leftEdge)) / (count - 1);
}

function getChartY(score) {
  return 180 - (score * 1.5);
}

function formatChartDate(dateValue) {
  return new Date(dateValue).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric'
  });
}

function ScoreChart({ scores }) {
  if (scores.length === 0) {
    return <p className="empty-history">Complete an interview to see your score trend.</p>;
  }

  const previousScore = scores.length > 1 ? scores[scores.length - 2].score : null;
  const latestScore = scores[scores.length - 1].score;
  const scoreChange = previousScore === null ? null : latestScore - previousScore;
  const width = Math.max(420, scores.length * 72 + 48);
  const points = scores
    .map((attempt, index) => `${getChartX(index, scores.length, width)},${getChartY(attempt.score)}`)
    .join(' ');

  return (
    <div className="performance-chart-scroll">
      <p
        className={[
          'score-change',
          scoreChange > 0 ? 'score-change-positive' : '',
          scoreChange < 0 ? 'score-change-negative' : ''
        ].filter(Boolean).join(' ')}
        aria-live="polite"
      >
        {scoreChange === null
          ? 'Complete another interview to compare scores.'
          : scoreChange > 0
            ? `Up ${scoreChange} points from your previous interview.`
            : scoreChange < 0
              ? `Down ${Math.abs(scoreChange)} points from your previous interview.`
              : 'No score change from your previous interview.'}
      </p>
      <svg
        className="performance-chart"
        viewBox={`0 0 ${width} 220`}
        width={width}
        height="220"
        role="img"
        aria-label="Interview scores in chronological order"
      >
        <line x1="40" y1="30" x2={width - 24} y2="30" />
        <line x1="40" y1="105" x2={width - 24} y2="105" />
        <line x1="40" y1="180" x2={width - 24} y2="180" />
        <text x="2" y="34">100%</text>
        <text x="12" y="109">50%</text>
        <text x="24" y="184">0%</text>
        <polyline points={points} />

        {scores.map((attempt, index) => {
          const x = getChartX(index, scores.length, width);
          const y = getChartY(attempt.score);
          const date = formatChartDate(attempt.submittedAt);

          return (
            <g key={attempt.id}>
              <circle cx={x} cy={y} r="5">
                <title>{`${attempt.role}: ${attempt.score}% on ${date}`}</title>
              </circle>
              <text className="performance-chart-date" x={x} y="210" textAnchor="middle">
                {date}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function RolePerformance({ roles }) {
  return (
    <article className="dashboard-card analytics-card">
      <h3>Role-wise performance</h3>
      {roles.length === 0 ? (
        <p className="empty-history">Role results will appear after a completed interview.</p>
      ) : (
        <ul className="analytics-list">
          {roles.map((item, index) => (
            <li key={item.role}>
              <div>
                <strong>{item.role}</strong>
                <span>{item.interviewCount} completed interview(s)</span>
              </div>
              <div className="topic-score">
                {index === 0 && <span className="topic-strong">Highest average</span>}
                {roles.length > 1 && index === roles.length - 1 && (
                  <span className="topic-weak">Lowest average</span>
                )}
                <strong className="history-score">{item.averageScore}%</strong>
              </div>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function getTopicLabel(score) {
  if (score >= 80) return { text: 'Strong', className: 'topic-strong' };
  if (score < 50) return { text: 'Needs practice', className: 'topic-weak' };
  return { text: 'Developing', className: 'topic-developing' };
}

function TopicPerformance({ analytics }) {
  const { categoryPerformance, strongTopics, weakTopics } = analytics;

  return (
    <article className="dashboard-card analytics-card">
      <h3>Strong and weak topics</h3>
      {categoryPerformance.length === 0 ? (
        <p className="empty-history">Topic results will appear when question categories are available.</p>
      ) : (
        <>
          <p className="topic-summary">
            Strong: {strongTopics.length ? strongTopics.map((topic) => topic.category).join(', ') : 'None yet'}
          </p>
          <p className="topic-summary">
            Needs practice: {weakTopics.length ? weakTopics.map((topic) => topic.category).join(', ') : 'None'}
          </p>
          <ul className="analytics-list">
            {categoryPerformance.map((topic) => {
              const status = getTopicLabel(topic.averageScore);
              return (
                <li key={topic.category}>
                  <div>
                    <strong>{topic.category}</strong>
                    <span>
                      {topic.questionCount} evaluated question(s), {topic.unansweredCount} unanswered
                    </span>
                  </div>
                  <div className="topic-score">
                    <span className={status.className}>{status.text}</span>
                    <strong>{topic.averageScore}%</strong>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </article>
  );
}

function ImprovementSuggestions({ suggestions }) {
  return (
    <article className="dashboard-card analytics-card">
      <h3>Suggestions for your next practice</h3>
      {suggestions.length === 0 ? (
        <p className="empty-history">Suggestions are not available yet.</p>
      ) : (
        <ul className="suggestion-list">
          {suggestions.map((suggestion) => <li key={suggestion}>{suggestion}</li>)}
        </ul>
      )}
    </article>
  );
}

function PerformanceAnalytics({ analytics }) {
  return (
    <section className="performance-section" aria-labelledby="performance-heading">
      <h2 id="performance-heading">Performance analytics</h2>
      <p className="form-intro">Based on your completed interviews and saved rule-based scores.</p>
      <div className="analytics-grid">
        <article className="dashboard-card analytics-card">
          <h3>Interview scores over time</h3>
          <ScoreChart scores={analytics.scoreTrend} />
        </article>
        <RolePerformance roles={analytics.rolePerformance} />
        <TopicPerformance analytics={analytics} />
        <ImprovementSuggestions suggestions={analytics.improvementSuggestions} />
      </div>
    </section>
  );
}

export default PerformanceAnalytics;
