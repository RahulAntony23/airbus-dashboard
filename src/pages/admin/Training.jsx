import { useState } from 'react'

const TOPICS = ['All topics', 'AI', 'Frontend', 'Backend']

const VIDEOS = [
  {
    id: 'aircAruvnKk',
    topic: 'AI',
    title: 'But what is a neural network?',
    channel: '3Blue1Brown',
    length: '19 min',
    level: 'Beginner',
  },
  {
    id: 'Ilg3gGewQ5U',
    topic: 'AI',
    title: 'Backpropagation, intuitively',
    channel: '3Blue1Brown',
    length: '20 min',
    level: 'Intermediate',
  },
  {
    id: 'pQN-pnXPaVg',
    topic: 'Frontend',
    title: 'HTML Full Course — Build a Website',
    channel: 'freeCodeCamp.org',
    length: '4 hr',
    level: 'Beginner',
  },
  {
    id: 'w7ejDZ8SWv8',
    topic: 'Frontend',
    title: 'React JS Crash Course',
    channel: 'Traversy Media',
    length: '1 hr',
    level: 'Intermediate',
  },
  {
    id: 'W6NZfCO5SIk',
    topic: 'Frontend',
    title: 'JavaScript Course for Beginners',
    channel: 'Programming with Mosh',
    length: '1 hr',
    level: 'Beginner',
  },
  {
    id: '8aGhZQkoFbQ',
    topic: 'Frontend',
    title: 'What the heck is the event loop anyway?',
    channel: 'JSConf',
    length: '25 min',
    level: 'Intermediate',
  },
  {
    id: 'fBNz5xF-Kx4',
    topic: 'Backend',
    title: 'Node.js Crash Course',
    channel: 'Traversy Media',
    length: '40 min',
    level: 'Beginner',
  },
  {
    id: 'HXV3zeQKqGY',
    topic: 'Backend',
    title: 'SQL Tutorial — Full Database Course',
    channel: 'freeCodeCamp.org',
    length: '4 hr',
    level: 'Beginner',
  },
  {
    id: 'rfscVS0vtbw',
    topic: 'Backend',
    title: 'Learn Python — Full Course for Beginners',
    channel: 'freeCodeCamp.org',
    length: '4 hr',
    level: 'Beginner',
  },
  {
    id: 'PkZNo7MFNFg',
    topic: 'Backend',
    title: 'Learn JavaScript — Full Course for Beginners',
    channel: 'freeCodeCamp.org',
    length: '3 hr',
    level: 'Beginner',
  },
]

export default function Training() {
  const [topic, setTopic] = useState('All topics')
  const visibleVideos = topic === 'All topics' ? VIDEOS : VIDEOS.filter((video) => video.topic === topic)

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <h1>Training</h1>
          <p>Curated YouTube tutorials for the team, grouped by topic.</p>
        </div>
      </div>

      <section className="panel">
        <div className="panel-heading">
          <h2>Video library</h2>
          <span className="panel-hint">Opens on YouTube</span>
        </div>
        <div className="panel-body">
          <div className="filter-bar">
            <label htmlFor="training-topic">Topic</label>
            <select
              id="training-topic"
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
            >
              {TOPICS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <span className="filter-count">{visibleVideos.length} video(s)</span>
          </div>

          <ul className="video-list">
            {visibleVideos.map((video) => (
              <li key={video.id} className="video-item">
                <a
                  className="video-thumb"
                  href={`https://www.youtube.com/watch?v=${video.id}`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Watch ${video.title} on YouTube`}
                >
                  <img
                    src={`https://img.youtube.com/vi/${video.id}/hqdefault.jpg`}
                    alt=""
                    loading="lazy"
                  />
                  <span className="video-play" aria-hidden="true">
                    ▶
                  </span>
                </a>
                <div className="video-meta">
                  <span className={`video-topic video-topic--${video.topic.toLowerCase()}`}>
                    {video.topic}
                  </span>
                  <h3>{video.title}</h3>
                  <p>{video.channel}</p>
                  <div className="video-details">
                    <span>{video.length}</span>
                    <span>{video.level}</span>
                  </div>
                </div>
                <a
                  className="button button--ghost button--small"
                  href={`https://www.youtube.com/watch?v=${video.id}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Watch on YouTube
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
