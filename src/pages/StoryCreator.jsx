
import { useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import "./StoryCreator.css";

function StoryCreator() {
  const navigate = useNavigate();
  const location = useLocation();

  const previousData = location.state || {};

  const selectedStoryType = previousData.storyType || "";

  const [title, setTitle] = useState(previousData.title || "");
  const [story, setStory] = useState(previousData.story || "");
  const [language, setLanguage] = useState(
    previousData.language || "English"
  );

  function handleContinue() {
    if (!title.trim() || !story.trim()) {
      alert("Please enter your story title and story.");
      return;
    }

    navigate("/characters", {
      state: {
        ...previousData,
        title,
        story,
        language,
      },
    });
  }

  function handleBack() {
    navigate("/create", {
      state: {
        ...previousData,
        title,
        story,
        language,
      },
    });
  }

  return (
    <div className="story-page">
      <nav className="story-navbar">
        <div
          className="story-logo"
          onClick={() => navigate("/")}
        >
          ✦ AnimeLife
        </div>

        <button type="button" onClick={handleBack}>
          Back
        </button>
      </nav>

      <main className="story-content">
        <div className="story-heading">
          <p className="story-eyebrow">
            YOUR STORY, YOUR ANIME
          </p>

          <h1>
            Let's bring your
            <span> story to life</span>
          </h1>

          <p>
            Start with your imagination. We'll help you
            turn it into an anime experience.
          </p>
        </div>

        <section className="story-form">
         

          <label htmlFor="story-title">
            Story title
          </label>

          <input
            id="story-title"
            type="text"
            placeholder="Give your anime story a title..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <label htmlFor="story-language">
            Story language
          </label>

          <select
            id="story-language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option>English</option>
            <option>Telugu</option>
            <option>Hindi</option>
            <option>Tamil</option>
            <option>Japanese</option>
            <option>Other</option>
          </select>

          <label htmlFor="story-text">
            Tell us your story
          </label>

          <textarea
            id="story-text"
            placeholder="Write your story here... Include characters, important moments, emotions, and how you want it to end."
            value={story}
            onChange={(e) => setStory(e.target.value)}
            rows={9}
          />

          <p className="story-hint">
            Tip: Include details about who is in your story,
            where it happens, and what makes it special.
          </p>

          <button
            type="button"
            className="story-continue"
            onClick={handleContinue}
          >
            Continue to Characters →
          </button>
        </section>
      </main>
    </div>
  );
}

export default StoryCreator;