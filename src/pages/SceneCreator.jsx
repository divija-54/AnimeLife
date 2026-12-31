import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./SceneCreator.css";

const createEmptyScene = () => ({
  id: Date.now() + Math.random(),
  title: "",
  location: "",
  description: "",
  characters: [],
  dialogue: "",
  mood: "",
  time: "",
 image: "",
imagePrompt: "",
videoUrl: "",
});

function SceneCreator() {
  const location = useLocation();
  const navigate = useNavigate();

  const storyData = location.state || {};
  const characters = storyData.characters || [];

  const [scenes, setScenes] = useState(() =>
    storyData.scenes?.length
      ? storyData.scenes
      : [createEmptyScene()]
  );

  const [generatingScenes, setGeneratingScenes] = useState([]);
  const [imageErrors, setImageErrors] = useState({});
  const [generatingVideoScenes, setGeneratingVideoScenes] = useState([]);
const [videoErrors, setVideoErrors] = useState({});

  const updateScene = (id, field, value) => {
    setScenes((previousScenes) =>
      previousScenes.map((scene) =>
        scene.id === id
          ? { ...scene, [field]: value }
          : scene
      )
    );
  };

  const handleVideoUpload = async (sceneId, file) => {
  if (!file) return;

  // Only allow MP4 videos
  if (file.type !== "video/mp4") {
    alert("Please select an MP4 video.");
    return;
  }

  // Maximum file size: 100 MB
  if (file.size > 100 * 1024 * 1024) {
    alert("Video size must be below 100 MB.");
    return;
  }

  try {
    const formData = new FormData();
    formData.append("video", file);

    const response = await fetch(
      "http://localhost:5000/upload-scene-video",
      {
        method: "POST",
        body: formData,
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Video upload failed."
      );
    }

    updateScene(sceneId, "videoUrl", data.videoUrl);

    alert("Scene video uploaded successfully!");
  } catch (error) {
    console.error("Video upload error:", error);
    alert(error.message || "Unable to upload video.");
  }
};
  const addScene = () => {
    setScenes((previousScenes) => [
      ...previousScenes,
      createEmptyScene(),
    ]);
  };

  const removeScene = (id) => {
    setScenes((previousScenes) =>
      previousScenes.filter((scene) => scene.id !== id)
    );
  };

  const toggleCharacter = (sceneId, characterName) => {
    setScenes((previousScenes) =>
      previousScenes.map((scene) => {
        if (scene.id !== sceneId) return scene;

        const selected = scene.characters || [];

        return {
          ...scene,
          characters: selected.includes(characterName)
            ? selected.filter((name) => name !== characterName)
            : [...selected, characterName],
        };
      })
    );
  };
  const handleGenerateVideo = async (scene) => {
  if (generatingVideoScenes.includes(scene.id)) return;

  if (!scene.image) {
    alert("Please generate or upload a scene image first.");
    return;
  }

  setVideoErrors((previous) => ({
    ...previous,
    [scene.id]: "",
  }));

  setGeneratingVideoScenes((previous) => [
    ...previous,
    scene.id,
  ]);

  try {
    // Step 1: Submit the scene image to Magic Hour.
    const response = await fetch(
      "http://localhost:5000/generate-magic-hour-video",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          image: scene.image,

          sceneTitle: scene.title || "AnimeLife Scene",

          prompt: `
Animate this existing anime scene.

Scene action:
${scene.description || "Bring the scene naturally to life."}

Location:
${scene.location || "Maintain the location shown in the image."}

Mood:
${scene.mood || "Natural and cinematic"}

Motion instructions:
- Preserve the exact characters and their facial identities.
- Preserve hairstyles, clothing and body proportions.
- Use natural, subtle character movements.
- Add gentle cinematic camera movement.
- Animate environmental elements naturally.
- Maintain the original anime art style.
- Do not introduce additional characters.
- Do not change the scene composition unnecessarily.
          `.trim(),
        }),
      }
    );

    const data = await response.json();

    if (!response.ok || !data.success || !data.projectId) {
      throw new Error(
        data.error || "Could not start AI video generation."
      );
    }

    const projectId = data.projectId;

    console.log("Magic Hour project:", projectId);
    console.log("Video generation started.");

    // Step 2: Check the generation status every 5 seconds.
    let completed = false;
    let attempts = 0;
    const maxAttempts = 60;

    while (!completed && attempts < maxAttempts) {
      await new Promise((resolve) =>
        setTimeout(resolve, 5000)
      );

      attempts += 1;

      const statusResponse = await fetch(
        `http://localhost:5000/magic-hour-video/${encodeURIComponent(projectId)}`
      );

      const statusData = await statusResponse.json();

      if (!statusResponse.ok) {
        throw new Error(
          statusData.error || "Could not check video status."
        );
      }

      console.log(
        `Video status (${attempts}):`,
        statusData.status
      );

      if (
        statusData.status === "queued" ||
        statusData.status === "rendering"
      ) {
        continue;
      }

      if (
        statusData.status === "error" ||
        statusData.status === "canceled" ||
        statusData.success === false
      ) {
        throw new Error(
          statusData.error || "Video generation failed."
        );
      }

      if (
        statusData.status === "complete" &&
        statusData.videoUrl
      ) {
        updateScene(
          scene.id,
          "videoUrl",
          statusData.videoUrl
        );

        completed = true;

        alert("Your AI-generated anime video is ready!");
      }
    }

    if (!completed) {
      throw new Error(
        "Video generation is taking longer than expected. Your project ID is: " +
        projectId +
        ". You can check it again later."
      );
    }
  } catch (error) {
    console.error("Magic Hour video error:", error);

    setVideoErrors((previous) => ({
      ...previous,
      [scene.id]:
        error.message || "Unable to generate the scene video.",
    }));
  } finally {
    setGeneratingVideoScenes((previous) =>
      previous.filter((id) => id !== scene.id)
    );
  }
};

  // Upload an image from the user's computer
  const handleImageChange = (sceneId, event) => {
    const file = event.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image file.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      updateScene(sceneId, "image", reader.result);
    };

    reader.readAsDataURL(file);

    // Allow selecting the same file again
    event.target.value = "";
  };

  // Build a strong identity profile for each selected character
  const buildCharacterIdentity = (character, index) => {
    // Supports older/simple character data stored as strings
    if (typeof character === "string") {
      return `
CHARACTER ${index + 1}

Name: ${character}

IDENTITY LOCK:
- This is a recurring established character.
- Preserve the same character identity in every scene.
- Keep the same face and facial structure.
- Keep the same hairstyle and hair color.
- Keep the same eye appearance and eye color.
- Keep the same apparent age.
- Keep the same body proportions and overall build.
- Do not redesign or replace this character.
- Do not turn this character into a different person.
`;
    }

    const role =
      character.role === "Other"
        ? character.customRole || "Other"
        : character.role || "Not specified";

    return `
CHARACTER ${index + 1}

Name: ${character.name || "Unknown"}
Age: ${character.age || "Not specified"}
Role: ${role}

VISUAL IDENTITY:
Appearance:
${character.appearance || "Not specified"}

Personality:
${character.personality || "Not specified"}

IDENTITY LOCK:
- This is an established recurring character in the anime.
- Preserve this exact character identity throughout the entire story.
- Preserve the face and facial structure.
- Preserve hairstyle and hair color.
- Preserve eye appearance and eye color when specified.
- Preserve apparent age.
- Preserve body proportions and overall build.
- Preserve skin tone when specified.
- Preserve every explicitly stated visual trait in the Appearance field.
- Preserve explicitly stated clothing unless the scene specifically requires a clothing change.
- Do not redesign this character.
- Do not replace this character with another person.
- Do not make this character noticeably older or younger.
- Do not merge this character's features with another character.
- Do not swap this character's appearance with another character.
`;
  };

// Get the reference image of a selected character

// Get reference images for all selected characters

// Get all selected characters that have reference images
const getSelectedCharacterReferences = (scene) => {
  const selectedCharacterNames = scene.characters || [];

  const selectedCharacters = characters.filter((character) => {
    const name =
      typeof character === "string"
        ? character
        : character.name;

    return selectedCharacterNames.includes(name);
  });

  return selectedCharacters
    .filter(
      (character) =>
        typeof character !== "string" &&
        character.referenceImage
    )
    .slice(0, 4)
    .map((character) => ({
      name: character.name,
      image: character.referenceImage,
    }));
};

// Resize a character reference image to below 512 x 512
const resizeReferenceImage = (imageData) => {
  return new Promise((resolve, reject) => {
    if (!imageData || typeof imageData !== "string") {
      reject(new Error("Invalid character reference image."));
      return;
    }

    const image = new Image();

    image.onload = () => {
      const maxSize = 511;

      const scale = Math.min(
        maxSize / image.width,
        maxSize / image.height,
        1
      );

      const canvas = document.createElement("canvas");

      canvas.width = Math.max(
        1,
        Math.round(image.width * scale)
      );

      canvas.height = Math.max(
        1,
        Math.round(image.height * scale)
      );

      const context = canvas.getContext("2d");

      if (!context) {
        reject(new Error("Could not resize the reference image."));
        return;
      }

      context.drawImage(
        image,
        0,
        0,
        canvas.width,
        canvas.height
      );

      resolve(canvas.toDataURL("image/jpeg", 0.9));
    };

    image.onerror = () => {
      reject(new Error("Could not load a character reference image."));
    };

    image.src = imageData;
  });
};



  // Build the AI image prompt
 

const buildImagePrompt = (scene) => {
  const cleanText = (value, limit, fallback = "Not specified") =>
    String(value || fallback)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, limit);

  const selectedCharacterNames = scene.characters || [];

  const selectedCharacters = characters.filter((character) => {
    const name =
      typeof character === "string"
        ? character
        : character.name;

    return selectedCharacterNames.includes(name);
  });

  const characterCount = selectedCharacters.length;

  // Keep important visual identity details for each character.
  const characterDetails = selectedCharacters
    .map((character, index) => {
      if (typeof character === "string") {
        return `Character ${index + 1}: ${character}`;
      }

      return [
        `Character ${index + 1}: ${character.name || "Unknown"}`,
        `Age: ${character.age || "Not specified"}`,
        `Appearance: ${cleanText(character.appearance, 150)}`,
      ].join(", ");
    })
    .join("\n")
    .slice(0, 430);

  const sceneTitle = cleanText(scene.title, 80, "Untitled scene");
  const location = cleanText(scene.location, 80);
  const description = cleanText(scene.description, 500);
  const mood = cleanText(scene.mood, 40);
  const time = cleanText(scene.time, 40);
  const dialogue = cleanText(scene.dialogue, 100, "None");

  const prompt = `
Create ONE beautiful cinematic Japanese anime illustration.

HIGHEST PRIORITY — SCENE ACTION AND OBJECTS:
${description}

Show every important object explicitly mentioned in the scene description.
Objects such as telescopes, umbrellas, books, phones and other props are essential.
Do not omit, replace or hide important objects.
Show characters performing the exact actions described.
Make important objects clearly visible and recognizable.

EXACT CHARACTER COUNT:
Show EXACTLY ${characterCount} human character(s).
${characterCount === 0 ? "Do not show any people." : "Every selected character must appear. No extra people, crowds or background pedestrians."}

CHARACTER IDENTITY:
${characterDetails || "No selected character profiles."}

Preserve each character's face, hairstyle, hair color, eyes, apparent age and body proportions.
Keep characters visually distinct.
Do not merge, replace or redesign characters.
Preserve their established appearance.

SCENE DETAILS:
Title: ${sceneTitle}
Location: ${location}
Mood: ${mood}
Time: ${time}
Dialogue: ${dialogue}

COMPOSITION:
Use a wide cinematic composition.
Keep all required characters and important objects inside the frame.
Make the scene action easy to understand.
Use natural poses and expressive faces.
Create a detailed background matching the location and time.
Use beautiful anime film lighting and clean line art.

IMPORTANT:
The described scene and its required objects must not be replaced by a generic anime image.
Generate one complete illustration, not a collage, character sheet or multiple panels.
No text or watermark.
`.trim();

  // Keep the prompt within Cloudflare's 2048-character limit.
  return prompt.slice(0, 2048);
};



  // Generate a real image using the backend
// Generate a real image using the backend

const handleGenerateImage = async (scene) => {
  if (generatingScenes.includes(scene.id)) return;

  const prompt = buildImagePrompt(scene);

  const selectedReferences =
    getSelectedCharacterReferences(scene);

  updateScene(scene.id, "imagePrompt", prompt);

  setImageErrors((previous) => ({
    ...previous,
    [scene.id]: "",
  }));

  setGeneratingScenes((previous) => [
    ...previous,
    scene.id,
  ]);

  try {
    // Resize all selected reference images
    const preparedReferences = await Promise.all(
      selectedReferences.map(async (reference) => ({
        name: reference.name,
        image: await resizeReferenceImage(reference.image),
      }))
    );

    // Tell the AI which character belongs to each reference image
   const referenceInstructions = preparedReferences
  .map(
    (reference, index) =>
      `Image ${index} is the character ${reference.name}. Maintain this character's exact facial features, hairstyle, hair color, eye color, and overall appearance. Do not mix this character's identity with another character.`
  )
  .join("\n");

    
const referenceSection = preparedReferences.length
  ? `\n\nCHARACTER REFERENCE IMAGES:\n${referenceInstructions}\nPreserve each character's visual identity using the corresponding reference image.`
  : "";

const maxPromptLength = 2048;

const availablePromptLength =
  maxPromptLength - referenceSection.length;

const finalPrompt =
  prompt.slice(0, Math.max(0, availablePromptLength)) +
  referenceSection;

    
    console.log(
      "Character references being sent:",
      preparedReferences.length
    );

    
const response = await fetch(
  "http://localhost:5000/generate-cloudflare-image",
  {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify({
     prompt: finalPrompt,

      referenceImages: preparedReferences.map(
        (reference) => reference.image
      ),
    }),
  }
);


    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Image generation failed."
      );
    }

    if (!data.image) {
      throw new Error(
        "The server did not return an image."
      );
    }

    updateScene(
      scene.id,
      "image",
      data.image.startsWith("data:image/")
        ? data.image
        : `data:image/png;base64,${data.image}`
    );

    console.log("Image generated successfully.");

    console.log(
      "Reference images used:",
      data.usedReference
    );

    console.log(
      "Reference image count:",
      data.referenceCount
    );

  } catch (error) {
    console.error("Image generation error:", error);

    setImageErrors((previous) => ({
      ...previous,
      [scene.id]:
        error.message ||
        "Could not generate the image. Please try again.",
    }));

  } finally {
    setGeneratingScenes((previous) =>
      previous.filter((id) => id !== scene.id)
    );
  }
};


  const handleContinue = () => {
    const isValid = scenes.every(
      (scene) =>
        scene.title.trim() &&
        scene.description.trim() &&
        scene.mood &&
        scene.time
    );

    if (!isValid) {
      alert("Please complete all scene details.");
      return;
    }

    navigate("/studio", {
      state: {
        ...storyData,
        scenes,
      },
    });
  };

  const handleBack = () => {
    navigate("/characters", {
      state: {
        ...storyData,
        scenes,
      },
    });
  };

  return (
    <div className="scene-page">
      <header className="scene-header">
        <div className="scene-logo">AnimeLife</div>
        <span>Scene Creator</span>
      </header>

      <main className="scene-container">
        <div className="scene-heading">
          <p className="scene-step">STEP 4 OF YOUR ANIME</p>

          <h1>Bring Your Story to Life</h1>

          <p>
            Create scenes with locations, characters,
            dialogue, mood, time, and images.
          </p>
        </div>

        <div className="scene-list">
          {scenes.map((scene, index) => (
            <section
              className="scene-card"
              key={scene.id}
            >
              <div className="scene-card-header">
                <h2>Scene {index + 1}</h2>

                {scenes.length > 1 && (
                  <button
                    type="button"
                    className="scene-remove"
                    onClick={() => removeScene(scene.id)}
                  >
                    Remove
                  </button>
                )}
              </div>

              <label>Scene Title</label>

              <input
                type="text"
                placeholder="e.g. A Meeting Under the Stars"
                value={scene.title}
                onChange={(event) =>
                  updateScene(
                    scene.id,
                    "title",
                    event.target.value
                  )
                }
              />

              <label>Location</label>

              <input
                type="text"
                placeholder="e.g. School rooftop"
                value={scene.location}
                onChange={(event) =>
                  updateScene(
                    scene.id,
                    "location",
                    event.target.value
                  )
                }
              />

              <label>Scene Description</label>

              <textarea
                rows="4"
                placeholder="Describe what happens in this scene..."
                value={scene.description}
                onChange={(event) =>
                  updateScene(
                    scene.id,
                    "description",
                    event.target.value
                  )
                }
              />

              <label>Mood</label>

              <select
                value={scene.mood}
                onChange={(event) =>
                  updateScene(
                    scene.id,
                    "mood",
                    event.target.value
                  )
                }
              >
                <option value="">
                  Choose scene mood
                </option>

                <option value="Happy">
                  Happy
                </option>

                <option value="Romantic">
                  Romantic
                </option>

                <option value="Peaceful">
                  Peaceful
                </option>

                <option value="Sad">
                  Sad
                </option>

                <option value="Emotional">
                  Emotional
                </option>

                <option value="Suspenseful">
                  Suspenseful
                </option>

                <option value="Mysterious">
                  Mysterious
                </option>

                <option value="Action">
                  Action
                </option>

                <option value="Funny">
                  Funny
                </option>

                <option value="Scary">
                  Scary
                </option>
              </select>

              <label>Time of Day</label>

              <select
                value={scene.time}
                onChange={(event) =>
                  updateScene(
                    scene.id,
                    "time",
                    event.target.value
                  )
                }
              >
                <option value="">
                  Choose time
                </option>

                <option value="Early Morning">
                  Early Morning
                </option>

                <option value="Morning">
                  Morning
                </option>

                <option value="Afternoon">
                  Afternoon
                </option>

                <option value="Evening">
                  Evening
                </option>

                <option value="Night">
                  Night
                </option>

                <option value="Midnight">
                  Midnight
                </option>
              </select>

              <label>
                Characters in this Scene
              </label>

              {characters.length > 0 ? (
                <div className="scene-character-list">
                  {characters.map(
                    (character, characterIndex) => {
                      const name =
                        typeof character === "string"
                          ? character
                          : character.name ||
                            `Character ${
                              characterIndex + 1
                            }`;

                      return (
                        <label
                          className="scene-character-option"
                          key={`${scene.id}-${name}`}
                        >
                          <input
                            type="checkbox"
                            checked={(
                              scene.characters || []
                            ).includes(name)}
                            onChange={() =>
                              toggleCharacter(
                                scene.id,
                                name
                              )
                            }
                          />

                          <span>{name}</span>
                        </label>
                      );
                    }
                  )}
                </div>
              ) : (
                <p className="scene-hint">
                  No characters were received.
                  You can still create scenes.
                </p>
              )}

              <label>Dialogue</label>

              <textarea
                rows="3"
                placeholder="Miyu: The stars are beautiful tonight..."
                value={scene.dialogue}
                onChange={(event) =>
                  updateScene(
                    scene.id,
                    "dialogue",
                    event.target.value
                  )
                }
              />

              {/* Scene Image Options */}
              <div className="scene-image-section">
                <h3>Scene Image</h3>

                <p>
                  Generate an actual anime image or
                  upload your own image.
                </p>

                <div className="scene-image-options">
                  <button
                    type="button"
                    className="scene-image-option"
                    disabled={generatingScenes.includes(
                      scene.id
                    )}
                    onClick={() =>
                      handleGenerateImage(scene)
                    }
                  >
                    {generatingScenes.includes(
                      scene.id
                    )
                      ? "Generating image..."
                      : "✨ Generate with AI"}
                  </button>

                  <label className="scene-image-option upload-option">
                    🖼️ Upload Image

                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(event) =>
                        handleImageChange(
                          scene.id,
                          event
                        )
                      }
                    />
                  </label>
                </div>

                {generatingScenes.includes(
                  scene.id
                ) && (
                  <p className="scene-hint">
                    Please wait while AnimeLife
                    generates your image.
                  </p>
                )}

                {imageErrors[scene.id] && (
                  <p
                    className="scene-image-error"
                    role="alert"
                  >
                    {imageErrors[scene.id]}
                  </p>
                )}

                {scene.imagePrompt && (
                  <div className="scene-image-prompt">
                    <h4>Image Prompt</h4>

                    <textarea
                      rows="7"
                      value={scene.imagePrompt}
                      onChange={(event) =>
                        updateScene(
                          scene.id,
                          "imagePrompt",
                          event.target.value
                        )
                      }
                    />
                  </div>
                )}

                {scene.image && (
                  <div className="scene-image-preview">
                    <img
                      src={scene.image}
                      alt={
                        scene.title ||
                        `Scene ${index + 1}`
                      }
                    />

                    <button
                      type="button"
                      onClick={() =>
                        updateScene(
                          scene.id,
                          "image",
                          ""
                        )
                      }
                    >
                      Remove Image
                    </button>
                  </div>
               
                )}
                {/* AI Video Generation */}
<div className="scene-video-generation">
  <h3>🎬 Scene Video</h3>

  <p>
    Turn your scene image into an animated anime video.
  </p>

  <button
    type="button"
    className="scene-image-option"
    disabled={
      !scene.image ||
      generatingVideoScenes.includes(scene.id)
    }
    onClick={() => handleGenerateVideo(scene)}
  >
    {generatingVideoScenes.includes(scene.id)
      ? "Generating video..."
      : "🎬 Generate Video with AI"}
  </button>

  {!scene.image && (
    <p className="scene-hint">
      Generate or upload a scene image first.
    </p>
  )}

  {generatingVideoScenes.includes(scene.id) && (
    <p className="scene-hint">
      Magic Hour is animating your scene. This may take a few minutes.
      Please keep this page open.
    </p>
  )}

  {videoErrors[scene.id] && (
    <p className="scene-video-error" role="alert">
      {videoErrors[scene.id]}
    </p>
  )}

  {scene.videoUrl && (
    <div className="scene-video-preview">
      <h4>Generated / Uploaded Video</h4>

      <video
        src={scene.videoUrl}
        controls
        playsInline
        preload="metadata"
      >
        Your browser does not support video playback.
      </video>
    </div>
  )}
</div>
              </div>

              {/* Scene Video Upload */}
              <div className="scene-video-section">
                <h3>Animate Your Scene</h3>

                <p>
                  Upload an animated MP4 video for this scene.
                </p>

                <label className="scene-image-option upload-option">
                  🎬 Upload Animated Video

                  <input
                    type="file"
                    accept="video/mp4,.mp4"
                    hidden
                    onChange={(event) => {
                      const file = event.target.files?.[0];

                      if (file) {
                        handleVideoUpload(scene.id, file);
                      }

                      event.target.value = "";
                    }}
                  />
                </label>

                {scene.videoUrl && (
                  <div className="scene-video-preview">
                    <h4>Scene Video Preview</h4>

                    <video
                      src={scene.videoUrl}
                      controls
                      width="100%"
                      style={{
                        maxWidth: "600px",
                        borderRadius: "12px",
                      }}
                    />

                    <button
                      type="button"
                      onClick={() =>
                        updateScene(
                          scene.id,
                          "videoUrl",
                          ""
                        )
                      }
                    >
                      Remove Video
                    </button>
                  </div>
                )}
              </div>

            </section>
          ))}

        </div>

        <button
          type="button"
          className="scene-add-button"
          onClick={addScene}
        >
          + Add Another Scene
        </button>

        <div className="scene-footer-actions">
          <button
            type="button"
            className="scene-back-button"
            onClick={handleBack}
          >
            Back to Characters
          </button>

          <button
            type="button"
            className="scene-continue-button"
            onClick={handleContinue}
          >
            Continue to Anime Studio →
          </button>
        </div>
      </main>
    </div>
  );
}

export default SceneCreator;