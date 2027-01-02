import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { listProjects } from "./projectStore";

function MyProjects() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    listProjects()
      .then(setProjects)
      .catch((error) => console.error("Could not load projects:", error));
  }, []);

  if (projects.length === 0) return null;

  return (
    <section className="features">
      <div className="section-heading">
        <p>YOUR SAVED WORK</p>
        <h2>My Projects</h2>
      </div>

      <div className="feature-grid">
        {[...projects].reverse().map((project) => (
          <div className="feature-card" key={project.id}>
            <h3>{project.title || "Untitled Anime"}</h3>
            <p>{(project.scenes || []).length} scenes</p>
            <button
              type="button"
              className="primary-btn"
              onClick={() => navigate("/studio", { state: project })}
            >
              Open
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

export default MyProjects;