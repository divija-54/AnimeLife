import { useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import "./CharacterCreator.css";

function CharacterCreator() {
  const navigate = useNavigate();
  const location = useLocation();

  const storyData = location.state || {};

  const [characters, setCharacters] = useState(() =>
    location.state?.characters?.length
      ? location.state.characters
      : [
          {
            id: Date.now(),
            name: "",
            age: "",
            role: "",
            customRole: "",
            appearance: "",
            personality: "",
            referenceImage: "",
          },
        ]
  );

  function updateCharacter(index, field, value) {
    setCharacters((previous) =>
      previous.map((character, i) =>
        i === index
          ? { ...character, [field]: value }
          : character
      )
    );
  }

  function addCharacter() {
    setCharacters((previous) => [
      ...previous,
      {
        id: Date.now() + Math.random(),
        name: "",
        age: "",
        role: "Supporting Character",
        customRole: "",
        appearance: "",
        personality: "",
        referenceImage: "",
      },
    ]);
  }

  function removeCharacter(index) {
    setCharacters((previous) =>
      previous.filter((_, i) => i !== index)
    );
  }

  // Handle character reference image upload
  function handleReferenceImageChange(index, event) {
    const file = event.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image file.");
      return;
    }

    // Optional size protection
    const maxSize = 10 * 1024 * 1024;

    if (file.size > maxSize) {
      alert("Please choose an image smaller than 10 MB.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      updateCharacter(
        index,
        "referenceImage",
        reader.result
      );
    };

    reader.readAsDataURL(file);

    // Allow selecting the same image again
    event.target.value = "";
  }

  function removeReferenceImage(index) {
    updateCharacter(index, "referenceImage", "");
  }

  function handleContinue() {
    const incomplete = characters.some(
      (character) =>
        !character.name.trim() ||
        !character.appearance.trim() ||
        (character.role === "Other" &&
          !character.customRole?.trim())
    );

    if (incomplete) {
      alert(
        "Please enter each character's name and appearance. If you select Other, please specify the character role."
      );
      return;
    }

    navigate("/scenes", {
      state: {
        ...storyData,
        characters,
      },
    });
  }

  function handleBack() {
    navigate("/story", {
      state: {
        ...storyData,
        characters,
      },
    });
  }

  return (
    <div className="character-page">
      <nav className="character-navbar">
        <div
          className="character-logo"
          onClick={() => navigate("/")}
        >
          ✦ AnimeLife
        </div>

        <button type="button" onClick={handleBack}>
          Back to Story
        </button>
      </nav>

      <main className="character-content">
        <header className="character-heading">
          <p className="character-eyebrow">
            MEET YOUR CHARACTERS
          </p>

          <h1>
            Create your
            <span> anime characters</span>
          </h1>

          <p>
            Bring the people in your story to life.
            Describe how they look and what makes them unique.
          </p>
        </header>

        <div className="character-story-info">
          <span>Your story</span>

          <strong>
            {storyData.title || "Untitled Story"}
          </strong>

          <p>
            {storyData.storyType ||
              "Story type not selected"}
          </p>
        </div>

        <section className="character-list">
          {characters.map((character, index) => (
            <article
              className="character-card"
              key={character.id ?? index}
            >
              <div className="character-card-heading">
                <h2>Character {index + 1}</h2>

                {characters.length > 1 && (
                  <button
                    type="button"
                    className="remove-character"
                    onClick={() => removeCharacter(index)}
                  >
                    Remove
                  </button>
                )}
              </div>

              <label>Character name *</label>

              <input
                value={character.name}
                onChange={(e) =>
                  updateCharacter(
                    index,
                    "name",
                    e.target.value
                  )
                }
                placeholder="e.g. Miyu"
              />

              <div className="character-row">
                <div>
                  <label>Age</label>

                  <input
                    type="number"
                    min="1"
                    max="120"
                    value={character.age}
                    onChange={(e) =>
                      updateCharacter(
                        index,
                        "age",
                        e.target.value
                      )
                    }
                    placeholder="e.g. 19"
                  />
                </div>

                <div>
                  <label>Role</label>

                  <select
                    value={character.role}
                    onChange={(e) =>
                      updateCharacter(
                        index,
                        "role",
                        e.target.value
                      )
                    }
                  >
                    <option value="">
                      Choose role
                    </option>

                    <option value="Main Character">
                      Main Character
                    </option>

                    <option value="Supporting Character">
                      Supporting Character
                    </option>

                    <option value="Villain">
                      Villain
                    </option>

                    <option value="Friend">
                      Friend
                    </option>

                    <option value="Family Member">
                      Family Member
                    </option>

                    <option value="Other">
                      Other
                    </option>
                  </select>
                </div>
              </div>

              {character.role === "Other" && (
                <div className="custom-role-field">
                  <label>
                    Specify Character Role *
                  </label>

                  <input
                    value={character.customRole || ""}
                    onChange={(e) =>
                      updateCharacter(
                        index,
                        "customRole",
                        e.target.value
                      )
                    }
                    placeholder="e.g. Teacher, Mentor, Doctor..."
                  />
                </div>
              )}

              <label>Appearance *</label>

              <textarea
                rows="3"
                value={character.appearance}
                onChange={(e) =>
                  updateCharacter(
                    index,
                    "appearance",
                    e.target.value
                  )
                }
                placeholder="Hair, eyes, clothing, and anime style..."
              />

              <label>Personality</label>

              <textarea
                rows="3"
                value={character.personality}
                onChange={(e) =>
                  updateCharacter(
                    index,
                    "personality",
                    e.target.value
                  )
                }
                placeholder="Kind, cheerful, shy, brave..."
              />

              {/* CHARACTER REFERENCE IMAGE */}
              <div className="character-reference-section">
                <label>
                  Character Reference Image
                </label>

                <p className="character-reference-help">
                  Upload a clear image of this character.
                  AnimeLife will use it as the character's
                  visual reference for future consistency.
                </p>

                {!character.referenceImage ? (
                  <label className="character-reference-upload">
                    📸 Upload Character Reference

                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(event) =>
                        handleReferenceImageChange(
                          index,
                          event
                        )
                      }
                    />
                  </label>
                ) : (
                  <div className="character-reference-preview">
                    <img
                      src={character.referenceImage}
                      alt={`${character.name || "Character"} reference`}
                    />

                    <button
                      type="button"
                      onClick={() =>
                        removeReferenceImage(index)
                      }
                    >
                      Remove Reference Image
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </section>

        <button
          type="button"
          className="add-character"
          onClick={addCharacter}
        >
          + Add Another Character
        </button>

        <button
          type="button"
          className="character-continue"
          onClick={handleContinue}
        >
          Continue to Scenes →
        </button>
      </main>
    </div>
  );
}

export default CharacterCreator;