
import { useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import "./CreateAnime.css";

function CreateAnime() {
  const navigate = useNavigate();
  const location = useLocation();

  const previousData = location.state || {};

  const [coverImage, setCoverImage] = useState(
    previousData.coverImage || ""
  );

  const storyTypes = [
    {
      icon: "❤️",
      title: "Love Story",
      description:
        "Create a romantic anime story for someone special.",
    },
    {
      icon: "🌸",
      title: "Life Journey",
      description:
        "Turn important moments of your life into an anime story.",
    },
    {
      icon: "📸",
      title: "Memories",
      description:
        "Recreate childhood, family, friendship, and special memories.",
    },
    {
      icon: "⚔️",
      title: "Fiction",
      description:
        "Create your own fantasy, adventure, or imaginary story.",
    },
    {
      icon: "✨",
      title: "Other",
      description:
        "Create any story that you have in your imagination.",
    },
  ];

  function handleImageChange(event) {
    const file = event.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select an image file.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setCoverImage(reader.result);
    };

    reader.readAsDataURL(file);
  }

  function handleStorySelect(storyType) {
    navigate("/story", {
      state: {
        ...previousData,
        storyType,
        coverImage,
      },
    });
  }

  return (
    <div className="create-page">
      <nav className="create-navbar">
        <div
          className="create-logo"
          onClick={() => navigate("/")}
          style={{ cursor: "pointer" }}
        >
          ✦ AnimeLife
        </div>

        <button
          type="button"
          className="back-btn"
          onClick={() => navigate("/")}
        >
          ← Back Home
        </button>
      </nav>

      <main className="create-content">
        <div className="create-heading">
          <p>LET'S CREATE SOMETHING SPECIAL</p>

          <h1>
            What kind of story
            <span> do you want to create?</span>
          </h1>

          <div className="heading-line"></div>

          <p className="subtitle">
            Choose a story type to begin your personalized
            anime experience.
          </p>
        </div>

        {/* Cover Image Selection */}
        <div className="cover-upload-section">
          <h2>Choose Your Anime Cover</h2>

          <p>
            Select an image from your computer to use as
            your anime cover.
          </p>

          <label className="cover-upload-btn">
            🖼️ Choose Cover Image

            <input
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              hidden
            />
          </label>

          {coverImage && (
            <div className="cover-preview">
              <img
                src={coverImage}
                alt="Anime cover preview"
              />

              <button
                type="button"
                onClick={() => setCoverImage("")}
              >
                Remove Image
              </button>
            </div>
          )}
        </div>

        <div className="story-grid">
          {storyTypes.map((story) => (
            <div
              className="story-card"
              key={story.title}
              onClick={() => handleStorySelect(story.title)}
            >
              <div className="story-icon">
                {story.icon}
              </div>

              <h2>{story.title}</h2>

              <p>{story.description}</p>

              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  handleStorySelect(story.title);
                }}
              >
                Start →
              </button>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

export default CreateAnime;