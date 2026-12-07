import { useState, useEffect } from "react";
import { supabase } from "../services/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import "../css/Team.css";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25MB
const MEDIA_BUCKET = "update_media";
const AVATAR_BUCKET = "avatars";

// Replace with your and Faizan's actual Supabase Auth UUIDs
const OWNER_ID = "30414b9f-f078-4216-8de2-497d17a38a11";
const FAIZAN_ID = "8b05b0ab-87cf-4ac6-b145-58909dbcc451";
const ANNOUNCER_IDS = new Set([OWNER_ID, FAIZAN_ID]);

function normalizeUrl(raw) {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function getYouTubeEmbedUrl(url) {
  const normalized = normalizeUrl(url);
  if (!normalized) return null;
  const match = normalized.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  return match ? `https://www.youtube.com/embed/${match[1]}` : null;
}

function formatUploadError(err) {
  const msg = err?.message || "Unexpected error";
  if (/failed to fetch/i.test(msg) || err?.name === "TypeError") {
    return "Network error while uploading (Failed to fetch). Check your connection, use a smaller MP4 under 25MB, or paste a YouTube link instead.";
  }
  if (/bucket not found/i.test(msg)) {
    return `Storage bucket "${MEDIA_BUCKET}" was not found in Supabase. Create it in Supabase Storage and try again.`;
  }
  return msg;
}

export default function Team() {
  const { user } = useAuth();
  const [userRole, setUserRole] = useState("user");
  const [members, setMembers] = useState([]);
  const [updates, setUpdates] = useState([]);
  const [feedbackList, setFeedbackList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Profile Editor State
  const [editingProfile, setEditingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [profileForm, setProfileForm] = useState({
    full_name: "",
    role_title: "",
    bio: "",
    avatar_url: "",
    twitter: "",
    linkedin: "",
    instagram: "",
    youtube: "",
    website: ""
  });

  // Feature Alert / Walkthrough State (Restricted to You & Faizan)
  const [postForm, setPostForm] = useState({
    category: "Feature Alert",
    title: "",
    content: "",
    external_link: "",
    video_url: ""
  });
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreview, setMediaPreview] = useState(null);

  // User Feedback Session State
  const [feedbackForm, setFeedbackForm] = useState({
    topic: "Feature Feedback",
    message: ""
  });
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [statusType, setStatusType] = useState("info");

  const setBanner = (type, message) => {
    setStatusType(type);
    setStatusMsg(message);
  };

  const isOwner = Boolean(user && user.id === OWNER_ID);
  const isFaizan = Boolean(user && user.id === FAIZAN_ID);
  const isAdmin = userRole === "admin";
  const canPublishAnnouncements = Boolean(
    user && (ANNOUNCER_IDS.has(user.id) || isAdmin)
  );
  const canEditTeamCard = Boolean(
    user && (isOwner || isFaizan || ["admin", "director", "curator"].includes(userRole))
  );

  useEffect(() => {
    fetchTeamData();
  }, [user]);

  useEffect(() => {
    return () => {
      if (mediaPreview?.url?.startsWith("blob:")) {
        URL.revokeObjectURL(mediaPreview.url);
      }
    };
  }, [mediaPreview]);

  const fetchTeamData = async () => {
    setLoading(true);
    try {
      if (user) {
        const { data: profileData } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();
        if (profileData?.role) setUserRole(profileData.role);
      } else {
        setUserRole("user");
      }

      const { data: teamData } = await supabase
        .from("team_members")
        .select("*")
        .order("display_order", { ascending: true });
      setMembers(teamData || []);

      if (user && teamData) {
        const mine = teamData.find((m) => m.user_id === user.id);
        if (mine) {
          setProfileForm({
            full_name: mine.full_name || "",
            role_title: mine.role_title || "",
            bio: mine.bio || "",
            avatar_url: mine.avatar_url || "",
            twitter: mine.socials?.twitter || "",
            linkedin: mine.socials?.linkedin || "",
            instagram: mine.socials?.instagram || "",
            youtube: mine.socials?.youtube || "",
            website: mine.socials?.website || ""
          });
        }
      }

      const { data: updatesData } = await supabase
        .from("team_updates")
        .select("*")
        .order("created_at", { ascending: false });
      setUpdates(updatesData || []);

      const { data: feedbackData } = await supabase
        .from("team_feedback")
        .select("*")
        .order("created_at", { ascending: false });
      setFeedbackList(feedbackData || []);
    } catch (err) {
      console.error("Error loading Team CMS:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !user || !canEditTeamCard) return;

    if (file.size > MAX_UPLOAD_BYTES) {
      setBanner("error", "Avatar image must be under 25MB.");
      e.target.value = "";
      return;
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `${user.id}/avatar.${ext}`;

    setUploadingAvatar(true);
    setBanner("info", "");
    try {
      const { error: uploadError } = await supabase.storage
        .from(AVATAR_BUCKET)
        .upload(filePath, file, {
          contentType: file.type || "image/jpeg",
          cacheControl: "3600",
          upsert: true
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(filePath);

      setProfileForm((prev) => ({
        ...prev,
        avatar_url: `${data.publicUrl}?t=${Date.now()}`
      }));
      setBanner("success", "Photo uploaded! Click 'Save Public Profile' to apply.");
    } catch (err) {
      setBanner("error", `Upload error: ${formatUploadError(err)}`);
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!user || !canEditTeamCard) return;
    setSaving(true);
    setBanner("info", "");

    const orderMap = { admin: 1, director: 2, curator: 3 };

    const payload = {
      user_id: user.id,
      full_name: profileForm.full_name.trim(),
      role_title: profileForm.role_title.trim(),
      bio: profileForm.bio.trim(),
      avatar_url: (profileForm.avatar_url || "").trim(),
      display_order: isOwner ? 1 : isFaizan ? 2 : (orderMap[userRole] ?? 4),
      socials: {
        twitter: normalizeUrl(profileForm.twitter),
        linkedin: normalizeUrl(profileForm.linkedin),
        instagram: normalizeUrl(profileForm.instagram),
        youtube: normalizeUrl(profileForm.youtube),
        website: normalizeUrl(profileForm.website)
      },
      updated_at: new Date().toISOString()
    };

    const { error } = await supabase
      .from("team_members")
      .upsert(payload, { onConflict: "user_id" });

    setSaving(false);
    if (error) {
      setBanner("error", `Error: ${formatUploadError(error)}`);
    } else {
      setBanner("success", "Profile updated live!");
      setEditingProfile(false);
      fetchTeamData();
    }
  };

  const handlePostMediaChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_UPLOAD_BYTES) {
      setBanner(
        "error",
        "File exceeds 25MB. For larger videos, paste a YouTube walkthrough link instead."
      );
      e.target.value = "";
      return;
    }

    const isVideo = file.type.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(file.name);
    const isImage =
      file.type.startsWith("image/") || /\.(jpg|jpeg|png|webp|gif|jfif)$/i.test(file.name);

    if (!isVideo && !isImage) {
      setBanner("error", "Please choose an image or MP4/WebM/MOV video file.");
      e.target.value = "";
      return;
    }

    if (mediaPreview?.url?.startsWith("blob:")) {
      URL.revokeObjectURL(mediaPreview.url);
    }

    setMediaFile(file);
    setMediaPreview({
      url: URL.createObjectURL(file),
      isVideo
    });
    setBanner("info", "");
  };

  const clearPostMedia = () => {
    if (mediaPreview?.url?.startsWith("blob:")) {
      URL.revokeObjectURL(mediaPreview.url);
    }
    setMediaFile(null);
    setMediaPreview(null);
  };

  const handlePublishUpdate = async (e) => {
    e.preventDefault();
    if (!canPublishAnnouncements) {
      setBanner("error", "Only designated announcement leads can publish feature alerts.");
      return;
    }
    if (!postForm.title.trim() || !postForm.content.trim()) return;

    setSaving(true);
    setBanner("info", "");

    let finalMediaUrl = null;
    let finalMediaType = null;

    try {
      if (mediaFile) {
        const ext = mediaFile.name.split(".").pop()?.toLowerCase() || "mp4";
        const filePath = `${user.id}/${Date.now()}.${ext}`;
        const contentType =
          mediaFile.type ||
          (mediaPreview?.isVideo ? `video/${ext === "mov" ? "quicktime" : ext}` : "image/jpeg");

        const { error: uploadError } = await supabase.storage
          .from(MEDIA_BUCKET)
          .upload(filePath, mediaFile, {
            contentType,
            cacheControl: "3600",
            upsert: false
          });

        if (uploadError) throw uploadError;

        const { data: publicData } = supabase.storage
          .from(MEDIA_BUCKET)
          .getPublicUrl(filePath);

        finalMediaUrl = publicData.publicUrl;
        finalMediaType = mediaPreview?.isVideo ? "video" : "image";
      } else if (postForm.video_url.trim()) {
        const embedUrl = getYouTubeEmbedUrl(postForm.video_url.trim());
        if (!embedUrl) {
          throw new Error("Enter a valid YouTube watch, share (youtu.be), or Shorts URL.");
        }
        finalMediaUrl = embedUrl;
        finalMediaType = "youtube";
      }

      const myCard = members.find((m) => m.user_id === user.id);
      const authorName = myCard?.full_name || user.email?.split("@")[0] || "Team Member";
      const normalizedExternal = normalizeUrl(postForm.external_link);

      const { error: insertError } = await supabase.from("team_updates").insert({
        author_id: user.id,
        author_name: authorName,
        category: postForm.category,
        title: postForm.title.trim(),
        content: postForm.content.trim(),
        external_link: normalizedExternal || null,
        media_url: finalMediaUrl,
        media_type: finalMediaType
      });

      if (insertError) throw insertError;

      setPostForm({
        category: "Feature Alert",
        title: "",
        content: "",
        external_link: "",
        video_url: ""
      });
      clearPostMedia();
      setBanner("success", "Published to MovieBuddy!");
      fetchTeamData();
    } catch (err) {
      setBanner("error", `Error: ${formatUploadError(err)}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUpdate = async (item) => {
    const canDeleteThisUpdate = Boolean(isOwner || (user && user.id === item.author_id));
    if (!canDeleteThisUpdate) {
      setBanner("error", "You can only delete your own announcements.");
      return;
    }

    if (item.media_url && item.media_type !== "youtube") {
      const marker = `/object/public/${MEDIA_BUCKET}/`;
      const idx = item.media_url.indexOf(marker);
      if (idx !== -1) {
        const storagePath = decodeURIComponent(
          item.media_url.slice(idx + marker.length).split("?")[0]
        );
        await supabase.storage.from(MEDIA_BUCKET).remove([storagePath]);
      }
    }

    const { error } = await supabase.from("team_updates").delete().eq("id", item.id);
    if (!error) {
      setUpdates((prev) => prev.filter((u) => u.id !== item.id));
      setBanner("success", "Update removed.");
    } else {
      setBanner("error", `Could not delete update: ${error.message}`);
    }
  };

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    if (!feedbackForm.message.trim()) return;

    setSubmittingFeedback(true);
    setBanner("info", "");

    const displayAuthor =
      user?.user_metadata?.full_name ||
      user?.email?.split("@")[0] ||
      "MovieBuddy User";

    const { error } = await supabase.from("team_feedback").insert({
      user_id: user?.id || null,
      author_name: displayAuthor,
      topic: feedbackForm.topic,
      message: feedbackForm.message.trim()
    });

    setSubmittingFeedback(false);
    if (error) {
      setBanner("error", `Could not send feedback: ${error.message}`);
    } else {
      setFeedbackForm({ topic: "Feature Feedback", message: "" });
      setBanner("success", "Thanks! Your feedback was shared.");
      fetchTeamData();
    }
  };

  const handleDeleteFeedback = async (id) => {
    const { error } = await supabase.from("team_feedback").delete().eq("id", id);
    if (!error) {
      setFeedbackList((prev) => prev.filter((item) => item.id !== id));
      setBanner("success", "Feedback entry removed.");
    } else {
      setBanner("error", `Could not remove feedback: ${error.message}`);
    }
  };

  const roleLabel = isOwner
    ? "Lead Owner"
    : isFaizan
    ? "Co-Lead"
    : userRole === "admin"
    ? "Lead Admin"
    : userRole === "director"
    ? "Growth Director"
    : "Media Curator";

  if (loading) {
    return (
      <div className="team-page-container">
        <p className="team-muted">Loading team &amp; updates...</p>
      </div>
    );
  }

  return (
    <div className="team-page-container">
      <header className="team-hero">
        <h1>Behind MovieBuddy</h1>
        <p>Meet the team building, scaling, and curating your cinema discovery experience.</p>
      </header>

      {statusMsg && (
        <div
          className={`cms-toast ${statusType === "error" ? "cms-toast--error" : "cms-toast--success"}`}
          role={statusType === "error" ? "alert" : "status"}
        >
          {statusMsg}
        </div>
      )}

      {/* ANNOUNCEMENT STUDIO (Locked to You & Faizan / Admin) */}
      {canPublishAnnouncements && (
        <section className="cms-admin-panel">
          <div className="cms-panel-header">
            <h2>⚡ Team CMS Studio ({roleLabel})</h2>
            {canEditTeamCard && (
              <button
                type="button"
                className="cms-toggle-btn"
                onClick={() => setEditingProfile(!editingProfile)}
              >
                {editingProfile ? "Close Profile Editor" : "✏️ Edit My Team Card"}
              </button>
            )}
          </div>

          {editingProfile && canEditTeamCard && (
            <form onSubmit={handleSaveProfile} className="cms-form-grid">
              <input
                type="text"
                placeholder="Full Display Name"
                value={profileForm.full_name}
                onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                required
              />
              <input
                type="text"
                placeholder="Title (e.g. Growth & Community Director)"
                value={profileForm.role_title}
                onChange={(e) => setProfileForm({ ...profileForm, role_title: e.target.value })}
                required
              />
              <div className="cms-file-upload-box">
                <label style={{ display: "block", fontSize: "0.85rem", marginBottom: "6px" }}>
                  Upload Profile Photo (Image File)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarFileChange}
                  disabled={uploadingAvatar}
                />
                {uploadingAvatar && <p className="team-muted">Uploading photo...</p>}
                {profileForm.avatar_url && (
                  <img
                    src={profileForm.avatar_url}
                    alt="Avatar preview"
                    style={{
                      width: "64px",
                      height: "64px",
                      borderRadius: "50%",
                      objectFit: "cover",
                      marginTop: "8px"
                    }}
                  />
                )}
              </div>
              <input
                type="text"
                inputMode="url"
                placeholder="X / Twitter URL (optional)"
                value={profileForm.twitter}
                onChange={(e) => setProfileForm({ ...profileForm, twitter: e.target.value })}
              />
              <input
                type="text"
                inputMode="url"
                placeholder="LinkedIn URL (optional)"
                value={profileForm.linkedin}
                onChange={(e) => setProfileForm({ ...profileForm, linkedin: e.target.value })}
              />
              <input
                type="text"
                inputMode="url"
                placeholder="Instagram / Portfolio URL (optional)"
                value={profileForm.website}
                onChange={(e) => setProfileForm({ ...profileForm, website: e.target.value })}
              />
              <textarea
                rows={3}
                placeholder="Short Bio (2-3 sentences about your role & vision)"
                value={profileForm.bio}
                onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                required
              />
              <button type="submit" className="cms-primary-btn" disabled={saving || uploadingAvatar}>
                {saving ? "Saving..." : "Save Public Profile"}
              </button>
            </form>
          )}

          <form onSubmit={handlePublishUpdate} className="cms-post-form">
            <h3>📢 Publish Feature Alert, Walkthrough, or Update</h3>
            <div className="cms-row">
              <select
                value={postForm.category}
                onChange={(e) => setPostForm({ ...postForm, category: e.target.value })}
              >
                <option value="Feature Alert">🚀 Feature Alert</option>
                <option value="Site Walkthrough">📖 Site Walkthrough / Guide</option>
                <option value="Community Idea">💡 Community Idea</option>
                <option value="Project Showcase">🎬 Project Showcase</option>
              </select>
              <input
                type="text"
                placeholder="Headline / Title"
                value={postForm.title}
                onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
                required
              />
            </div>

            <textarea
              rows={3}
              placeholder="Write update details, step-by-step walkthrough, or guidance for users..."
              value={postForm.content}
              onChange={(e) => setPostForm({ ...postForm, content: e.target.value })}
              required
            />

            <div className="cms-row">
              <div className="cms-file-upload-box">
                <label style={{ display: "block", fontSize: "0.85rem", marginBottom: "6px" }}>
                  Attach Image or Short Video (MP4 / WebM / MOV, max 25MB)
                </label>
                <input
                  type="file"
                  accept="image/*,video/mp4,video/webm,video/quicktime"
                  onChange={handlePostMediaChange}
                  disabled={saving}
                />
              </div>

              <input
                type="text"
                inputMode="url"
                placeholder="Or YouTube Walkthrough Link (optional)"
                value={postForm.video_url}
                onChange={(e) => setPostForm({ ...postForm, video_url: e.target.value })}
                disabled={Boolean(mediaFile)}
              />
            </div>

            {mediaPreview && (
              <div className="cms-media-preview">
                {mediaPreview.isVideo ? (
                  <video
                    src={mediaPreview.url}
                    controls
                    playsInline
                    preload="metadata"
                    style={{ maxWidth: "100%", maxHeight: "220px", borderRadius: "10px" }}
                  />
                ) : (
                  <img
                    src={mediaPreview.url}
                    alt="Post preview"
                    style={{ maxWidth: "100%", maxHeight: "220px", borderRadius: "10px" }}
                  />
                )}
                <button type="button" onClick={clearPostMedia}>
                  Remove Media
                </button>
              </div>
            )}

            <div className="cms-row">
              <input
                type="text"
                inputMode="url"
                placeholder="Optional Link (Social post, demo, or form URL)"
                value={postForm.external_link}
                onChange={(e) => setPostForm({ ...postForm, external_link: e.target.value })}
              />
              <button type="submit" className="cms-primary-btn" disabled={saving || uploadingAvatar}>
                {saving ? "Publishing..." : "Publish Live"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* PUBLIC TEAM CARDS */}
      <section className="team-cards-grid">
        {members.length === 0 ? (
          <p className="team-muted">Team profiles coming soon.</p>
        ) : (
          members.map((member) => (
            <div key={member.id} className="team-member-card">
              <img
                src={
                  member.avatar_url ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(
                    member.full_name
                  )}&background=dc2626&color=fff&size=150`
                }
                alt={member.full_name}
                className="team-avatar"
                loading="lazy"
              />
              <h3>{member.full_name}</h3>
              <span className="team-role-badge">{member.role_title}</span>
              <p className="team-bio">{member.bio}</p>

              <div className="team-socials">
                {member.socials?.twitter && (
                  <a href={member.socials.twitter} target="_blank" rel="noreferrer">
                    X / Twitter
                  </a>
                )}
                {member.socials?.linkedin && (
                  <a href={member.socials.linkedin} target="_blank" rel="noreferrer">
                    LinkedIn
                  </a>
                )}
                {member.socials?.website && (
                  <a href={member.socials.website} target="_blank" rel="noreferrer">
                    Connect / Portfolio
                  </a>
                )}
              </div>
            </div>
          ))
        )}
      </section>

      {/* OFFICIAL FEATURE ALERTS & ANNOUNCEMENTS */}
      <section className="team-updates-section">
        <h2>Feature Alerts &amp; Walkthroughs</h2>
        {updates.length === 0 ? (
          <p className="team-muted">No announcements posted yet.</p>
        ) : (
          <div className="updates-feed">
            {updates.map((item) => (
              <article key={item.id} className="update-card">
                <div className="update-meta">
                  <span className="update-tag">{item.category}</span>
                  <span>
                    Posted by <strong>{item.author_name}</strong> •{" "}
                    {new Date(item.created_at).toLocaleDateString()}
                  </span>
                  {(isOwner || user?.id === item.author_id) && (
                    <button
                      type="button"
                      className="delete-post-btn"
                      onClick={() => handleDeleteUpdate(item)}
                    >
                      Delete
                    </button>
                  )}
                </div>

                <h3>{item.title}</h3>
                <p>{item.content}</p>

                {item.media_url && item.media_type === "image" && (
                  <img
                    src={item.media_url}
                    alt={item.title}
                    loading="lazy"
                    className="update-media-img"
                  />
                )}

                {item.media_url && item.media_type === "video" && (
                  <video
                    src={item.media_url}
                    controls
                    playsInline
                    preload="metadata"
                    className="update-media-video"
                  />
                )}

                {item.media_url && item.media_type === "youtube" && (
                  <div className="update-video-embed">
                    <iframe
                      src={item.media_url}
                      title={item.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                )}

                {item.external_link && (
                  <a
                    href={item.external_link}
                    target="_blank"
                    rel="noreferrer"
                    className="update-link"
                  >
                    Learn More →
                  </a>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* COMMUNITY FEEDBACK SESSIONS */}
      <section className="team-feedback-section">
        <h2>💬 Feedback Sessions</h2>
        <p className="team-muted">
          Share feedback on Top 5 sharing, request dramas/movies, or flag anything that feels off.
        </p>

        <form onSubmit={handleSubmitFeedback} className="cms-post-form team-feedback-form">
          <div className="cms-row">
            <select
              className="team-feedback-select"
              value={feedbackForm.topic}
              onChange={(e) => setFeedbackForm({ ...feedbackForm, topic: e.target.value })}
            >
              <option value="Feature Feedback">✨ Feature Feedback</option>
              <option value="Movie / Drama Request">🎬 Movie / Drama Request</option>
              <option value="Bug Report">🐛 Bug / Glitch Report</option>
              <option value="General Idea">💡 General Idea</option>
            </select>
          </div>

          <textarea
            className="team-feedback-textarea"
            rows={3}
            placeholder="Write your feedback or suggestion for MovieBuddy..."
            value={feedbackForm.message}
            onChange={(e) => setFeedbackForm({ ...feedbackForm, message: e.target.value })}
            required
          />

          <button type="submit" className="cms-primary-btn" disabled={submittingFeedback}>
            {submittingFeedback ? "Sending..." : "Post Feedback"}
          </button>
        </form>

        {feedbackList.length === 0 ? (
          <p className="team-muted">No feedback posted yet. Be the first to share your thoughts.</p>
        ) : (
          <div className="updates-feed">
            {feedbackList.map((entry) => (
              <article key={entry.id} className="update-card">
                <div className="update-meta">
                  <span className="update-tag">{entry.topic}</span>
                  <span>
                    From <strong>{entry.author_name}</strong> •{" "}
                    {new Date(entry.created_at).toLocaleDateString()}
                  </span>
                  {(user?.id === entry.user_id || canPublishAnnouncements) && (
                    <button
                      type="button"
                      className="delete-post-btn"
                      onClick={() => handleDeleteFeedback(entry.id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
                <p>{entry.message}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}