
import "./App.css";
import {
  BrowserRouter,
  Routes,
  Route,
  useNavigate,
} from "react-router-dom";

import CreateAnime from "./pages/CreateAnime";
import StoryCreator from "./pages/StoryCreator";
import CharacterCreator from "./pages/CharacterCreator";
import SceneCreator from "./pages/SceneCreator";
import AnimeStudio from "./pages/AnimeStudio";
import AnimeViewer from "./pages/AnimeViewer";
import MyProjects from "./MyProjects";
function Home() {
  const navigate = useNavigate();

  function goToCreate() {
    navigate("/create");
  }

  function scrollToFeatures() {
    document.getElementById("features")?.scrollIntoView({
      behavior: "smooth",
    });
  }

  function scrollToHow() {
    document.getElementById("how")?.scrollIntoView({
      behavior: "smooth",
    });
  }

  return (
    <div className="app">
      {/* Navigation */}
      <nav className="navbar">
        <div
          className="logo"
          onClick={() => navigate("/")}
          style={{ cursor: "pointer" }}
        >
          ✦ AnimeLife
        </div>

        <div className="nav-links">
          <a
            href="#features"
            onClick={(e) => {
              e.preventDefault();
              scrollToFeatures();
            }}
          >
            Features
          </a>

          <a
            href="#how"
            onClick={(e) => {
              e.preventDefault();
              scrollToHow();
            }}
          >
            How It Works
          </a>

          <button
            className="login-btn"
            type="button"
            onClick={() =>
              alert("Login functionality will be added later!")
            }
          >
            Login
          </button>

          <button
            className="create-btn"
            type="button"
            onClick={goToCreate}
          >
            Create Anime
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="hero">
        <div className="hero-content">
          <p className="small-title">
            ✨ YOUR STORY. YOUR ANIME.
          </p>

          <h1>
            Turn Your Story Into
            <span> Anime</span>
          </h1>

          <p className="hero-text">
            Transform your memories, relationships and imagination into
            personalized anime stories, scenes and experiences.
          </p>

          <div className="hero-buttons">
            <button
              className="primary-btn"
              type="button"
              onClick={goToCreate}
            >
              Create Your Anime ✦
            </button>

            <button
              className="secondary-btn"
              type="button"
              onClick={scrollToFeatures}
            >
              Explore Features
            </button>
          </div>
        </div>

        <div className="hero-art">
          <div className="anime-card">
            <div className="sparkle">✦</div>
            <div className="character-placeholder">🌸</div>
            <p>Your Story</p>
            <span>comes to life</span>
          </div>
        </div>
      </section>

            <MyProjects />
      {/* Features */}
      <section id="features" className="features">
        <div className="section-heading">
          <p>CREATE WITHOUT LIMITS</p>
          <h2>Bring Your Imagination to Life</h2>
        </div>

        <div className="feature-grid">
          <div className="feature-card">
            <div className="feature-icon">📖</div>
            <h3>Story Creator</h3>
            <p>
              Turn your real-life memories or imaginary stories into
              personalized anime scenes.
            </p>
          </div>

          <div className="feature-card">
            <div className="feature-icon">👤</div>
            <h3>Character Creator</h3>
            <p>
              Create characters using descriptions and reference photos.
            </p>
          </div>

          <div className="feature-card">
            <div className="feature-icon">👗</div>
            <h3>Outfit Control</h3>
            <p>
              Choose different outfits, colors and appearances for every scene.
            </p>
          </div>

          <div className="feature-card">
            <div className="feature-icon">🎬</div>
            <h3>Anime Scenes</h3>
            <p>
              Build a scene-by-scene storyboard from your story.
            </p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how" className="how-section">
        <div className="section-heading">
          <p>HOW IT WORKS</p>
          <h2>From Story to Anime</h2>
        </div>

        <div className="steps">
          <div className="step">
            <div className="step-number">01</div>
            <h3>Write Your Story</h3>
            <p>
              Tell AnimeLife about your memory, relationship, adventure or
              imagination.
            </p>
          </div>

          <div className="step">
            <div className="step-number">02</div>
            <h3>Create Characters</h3>
            <p>
              Define your characters, appearances, ages and outfits.
            </p>
          </div>

          <div className="step">
            <div className="step-number">03</div>
            <h3>Build Scenes</h3>
            <p>
              Decide the location, action, dialogue and appearance for every
              scene.
            </p>
          </div>

          <div className="step">
            <div className="step-number">04</div>
            <h3>Watch Your Anime</h3>
            <p>
              Preview your personalized anime experience and share it privately.
            </p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="cta">
        <h2>Your story deserves to be an anime.</h2>

        <p>
          Start creating your personalized anime experience today.
        </p>

        <button
          className="primary-btn"
          type="button"
          onClick={goToCreate}
        >
          Start Creating ✦
        </button>
      </section>

      {/* Footer */}
      <footer>
        <div
          className="logo"
          onClick={() => navigate("/")}
          style={{ cursor: "pointer" }}
        >
          ✦ AnimeLife
        </div>

        <p>
          Turn your imagination into an anime experience.
        </p>

        <p className="copyright">
          © 2026 AnimeLife. All rights reserved.
        </p>
      </footer>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
  <Route path="/" element={<Home />} />
  <Route path="/create" element={<CreateAnime />} />
  <Route path="/story" element={<StoryCreator />} />
  <Route path="/characters" element={<CharacterCreator />} />
  <Route path="/scenes" element={<SceneCreator />} />
  <Route path="/studio" element={<AnimeStudio />} />
  <Route path="/watch" element={<AnimeViewer />} />
</Routes>
    </BrowserRouter>
  );
}

export default App;