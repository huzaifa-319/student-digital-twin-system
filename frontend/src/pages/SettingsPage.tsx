import { useEffect, useState } from "react";
import { Button } from "../components/ui/Button";
import { PageHead } from "../components/ui/PageHead";
import {
  getSettings,
  updateSettings,
  type ApiSettings,
  type ApiGradingRule,
} from "../services/api";

const defaultGradingRules: ApiGradingRule[] = [
  { grade: "A", minPercentage: 80, maxPercentage: 100, gradePoints: 4.0 },
  { grade: "A-", minPercentage: 76, maxPercentage: 79.99, gradePoints: 3.8 },
  { grade: "B+", minPercentage: 72, maxPercentage: 75.99, gradePoints: 3.5 },
  { grade: "B", minPercentage: 68, maxPercentage: 71.99, gradePoints: 3.0 },
  { grade: "B-", minPercentage: 64, maxPercentage: 67.99, gradePoints: 2.8 },
  { grade: "C+", minPercentage: 60, maxPercentage: 63.99, gradePoints: 2.5 },
  { grade: "C", minPercentage: 55, maxPercentage: 59.99, gradePoints: 2.0 },
  { grade: "D", minPercentage: 50, maxPercentage: 54.99, gradePoints: 1.0 },
  { grade: "F", minPercentage: 0, maxPercentage: 49.99, gradePoints: 0.0 },
];

export function SettingsPage() {
  const [settings, setSettings] = useState<ApiSettings | null>(null);
  const [tab, setTab] = useState("General");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    void getSettings()
      .then((response) => {
        setSettings({
          ...response.data,
          gradingRules: response.data.gradingRules?.length
            ? response.data.gradingRules
            : defaultGradingRules,
        });
      })
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : "Unable to load settings.",
        ),
      )
      .finally(() => setLoading(false));
  }, []);

  const updateRule = (
    index: number,
    field: keyof ApiGradingRule,
    value: string,
  ) => {
    if (!settings) return;

    const updatedRules = settings.gradingRules.map((rule, i) =>
      i === index
        ? {
            ...rule,
            [field]: field === "grade" ? value : Number(value),
          }
        : rule,
    );

    setSettings({ ...settings, gradingRules: updatedRules });
  };

  const addRule = () => {
    if (!settings) return;

    setSettings({
      ...settings,
      gradingRules: [
        ...settings.gradingRules,
        {
          grade: "",
          minPercentage: 0,
          maxPercentage: 0,
          gradePoints: 0,
        },
      ],
    });
  };

  const removeRule = (index: number) => {
    if (!settings) return;

    setSettings({
      ...settings,
      gradingRules: settings.gradingRules.filter((_, i) => i !== index),
    });
  };

  const validateRules = (rules: ApiGradingRule[]) => {
    if (!rules.length) return "At least one grading rule is required.";

    const grades = new Set<string>();

    for (const rule of rules) {
      if (!rule.grade.trim()) return "Every rule must have a grade name.";

      if (grades.has(rule.grade.trim().toUpperCase())) {
        return `Duplicate grade: ${rule.grade}`;
      }

      grades.add(rule.grade.trim().toUpperCase());

      if (
        !Number.isFinite(rule.minPercentage) ||
        !Number.isFinite(rule.maxPercentage) ||
        !Number.isFinite(rule.gradePoints)
      ) {
        return `Invalid numeric value for grade ${rule.grade}.`;
      }

      if (
        rule.minPercentage < 0 ||
        rule.maxPercentage > 100 ||
        rule.minPercentage > rule.maxPercentage
      ) {
        return `Invalid percentage range for grade ${rule.grade}.`;
      }

      if (rule.gradePoints < 0 || rule.gradePoints > 4) {
        return `Grade points for ${rule.grade} must be between 0 and 4.`;
      }
    }

    const sorted = [...rules].sort((a, b) => a.minPercentage - b.minPercentage);

    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].minPercentage <= sorted[i - 1].maxPercentage) {
        return "Grading percentage ranges must not overlap.";
      }
    }

    return "";
  };

  const save = async () => {
    if (!settings) return;

    const validationError = validateRules(settings.gradingRules);

    if (validationError) {
      setError(validationError);
      setNotice("");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await updateSettings(settings);

      setSettings({
        ...response.data,
        gradingRules: response.data.gradingRules?.length
          ? response.data.gradingRules
          : settings.gradingRules,
      });

      setNotice("Settings saved successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save settings.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <>
        <PageHead
          title="Settings"
          sub="Configure your institution, notifications, and system preferences."
        />
        <p role="status">Loading settings...</p>
      </>
    );
  }

  if (!settings) {
    return (
      <>
        <PageHead
          title="Settings"
          sub="Configure your institution, notifications, and system preferences."
        />
        <p role="alert">{error || "Settings unavailable."}</p>
      </>
    );
  }

  return (
    <>
      <PageHead
        title="Settings"
        sub="Configure your institution, notifications, and system preferences."
      />

      {error && (
        <div className="course-load-error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="attendance-success" role="status">
          {notice}
        </div>
      )}

      <div className="settings-layout">
        <aside className="card settings-nav">
          {[
            "General",
            "Branding",
            "Academic",
            "Security",
            "Notifications",
            "Appearance",
          ].map((item) => (
            <button
              key={item}
              className={tab === item ? "active" : ""}
              onClick={() => setTab(item)}
            >
              {item}
            </button>
          ))}
        </aside>

        <section className="card settings-form">
          {tab === "General" && (
            <>
              <h2>Institution settings</h2>
              <p>Update your university core information and defaults.</p>
              <div className="form-grid">
                <label>
                  University name
                  <input
                    value={settings.universityName}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        universityName: e.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Institution email
                  <input
                    type="email"
                    value={settings.institutionEmail}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        institutionEmail: e.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Contact number
                  <input
                    value={settings.contactNumber}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        contactNumber: e.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Academic year
                  <input
                    value={settings.academicYear}
                    onChange={(e) =>
                      setSettings({ ...settings, academicYear: e.target.value })
                    }
                  />
                </label>
                <label>
                  Address
                  <input
                    value={settings.address}
                    onChange={(e) =>
                      setSettings({ ...settings, address: e.target.value })
                    }
                  />
                </label>
                <label>
                  Time zone
                  <input
                    value={settings.timezone}
                    onChange={(e) =>
                      setSettings({ ...settings, timezone: e.target.value })
                    }
                  />
                </label>
              </div>
            </>
          )}

          {tab === "Branding" && (
            <>
              <h2>Branding</h2>
              <p>Configure the institution name and logo URL.</p>
              <div className="form-grid">
                <label>
                  Logo URL
                  <input
                    value={settings.logoUrl}
                    onChange={(e) =>
                      setSettings({ ...settings, logoUrl: e.target.value })
                    }
                    placeholder="https://..."
                  />
                </label>
              </div>
              {settings.logoUrl && (
                <img
                  src={settings.logoUrl}
                  alt="University logo preview"
                  style={{ maxWidth: 180, maxHeight: 90, marginTop: 16 }}
                />
              )}
            </>
          )}

          {tab === "Academic" && (
            <>
              <h2>Academic configuration</h2>
              <p>
                Configure academic thresholds and the grading rules used for GPA
                calculations.
              </p>

              <div className="form-grid">
                <label>
                  Attendance threshold (%)
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={settings.attendanceThreshold}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        attendanceThreshold: Number(e.target.value),
                      })
                    }
                  />
                </label>

                <label>
                  Recommendation threshold (%)
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={settings.recommendationThreshold}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        recommendationThreshold: Number(e.target.value),
                      })
                    }
                  />
                </label>

                <label>
                  Grading scale name
                  <input
                    value={settings.gradingScale}
                    onChange={(e) =>
                      setSettings({ ...settings, gradingScale: e.target.value })
                    }
                  />
                </label>
              </div>

              <h3 style={{ marginTop: 24 }}>Grading rules</h3>
              <p>
                These rules determine the grade and grade points from a course's
                final percentage.
              </p>

              <div style={{ overflowX: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    marginTop: 12,
                  }}
                >
                  <thead>
                    <tr>
                      <th style={{ textAlign: "left", padding: 8 }}>Grade</th>
                      <th style={{ textAlign: "left", padding: 8 }}>
                        Minimum %
                      </th>
                      <th style={{ textAlign: "left", padding: 8 }}>
                        Maximum %
                      </th>
                      <th style={{ textAlign: "left", padding: 8 }}>
                        Grade points
                      </th>
                      <th style={{ padding: 8 }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {settings.gradingRules.map((rule, index) => (
                      <tr key={`${rule.grade}-${index}`}>
                        <td style={{ padding: 6 }}>
                          <input
                            aria-label={`Grade name row ${index + 1}`}
                            value={rule.grade}
                            onChange={(e) =>
                              updateRule(index, "grade", e.target.value)
                            }
                            style={{ width: 65 }}
                          />
                        </td>
                        <td style={{ padding: 6 }}>
                          <input
                            aria-label={`Minimum percentage for ${rule.grade}`}
                            type="number"
                            min={0}
                            max={100}
                            step="0.01"
                            value={rule.minPercentage}
                            onChange={(e) =>
                              updateRule(index, "minPercentage", e.target.value)
                            }
                            style={{ width: 85 }}
                          />
                        </td>
                        <td style={{ padding: 6 }}>
                          <input
                            aria-label={`Maximum percentage for ${rule.grade}`}
                            type="number"
                            min={0}
                            max={100}
                            step="0.01"
                            value={rule.maxPercentage}
                            onChange={(e) =>
                              updateRule(index, "maxPercentage", e.target.value)
                            }
                            style={{ width: 85 }}
                          />
                        </td>
                        <td style={{ padding: 6 }}>
                          <input
                            aria-label={`Grade points for ${rule.grade}`}
                            type="number"
                            min={0}
                            max={4}
                            step="0.1"
                            value={rule.gradePoints}
                            onChange={(e) =>
                              updateRule(index, "gradePoints", e.target.value)
                            }
                            style={{ width: 85 }}
                          />
                        </td>
                        <td style={{ padding: 6, textAlign: "center" }}>
                          <button
                            type="button"
                            onClick={() => removeRule(index)}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button type="button" onClick={addRule} style={{ marginTop: 14 }}>
                + Add grading rule
              </button>
            </>
          )}

          {tab === "Security" && (
            <>
              <h2>Users and security</h2>
              <p>Role permissions are enforced by the backend.</p>
              <div className="toggle-row">
                <div>
                  <b>Account security</b>
                  <p>Minimum password length: 8 characters</p>
                </div>
              </div>
              <div className="toggle-row">
                <div>
                  <b>Supported roles</b>
                  <p>Super Admin, Admin, Faculty, Student</p>
                </div>
              </div>
            </>
          )}

          {tab === "Notifications" && (
            <>
              <h2>Notifications</h2>
              {(
                [
                  ["email", "Email notifications"],
                  ["academicAlerts", "Academic alerts"],
                  ["attendanceAlerts", "Attendance alerts"],
                  ["examinationResults", "Examination result notifications"],
                  ["recommendations", "Recommendation notifications"],
                ] as const
              ).map(([key, label]) => (
                <div className="toggle-row" key={key}>
                  <div>
                    <b>{label}</b>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.notifications[key]}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        notifications: {
                          ...settings.notifications,
                          [key]: e.target.checked,
                        },
                      })
                    }
                  />
                </div>
              ))}
            </>
          )}

          {tab === "Appearance" && (
            <>
              <h2>Appearance</h2>
              <div className="form-grid">
                <label>
                  Theme
                  <select
                    value={settings.appearance.theme}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        appearance: {
                          ...settings.appearance,
                          theme: e.target
                            .value as ApiSettings["appearance"]["theme"],
                        },
                      })
                    }
                  >
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                    <option value="system">System</option>
                  </select>
                </label>
              </div>
              <div className="toggle-row">
                <div>
                  <b>Compact sidebar</b>
                  <p>Reduce sidebar spacing when supported.</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.appearance.sidebarCompact}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      appearance: {
                        ...settings.appearance,
                        sidebarCompact: e.target.checked,
                      },
                    })
                  }
                />
              </div>
            </>
          )}

          <div className="form-actions">
            <Button secondary onClick={() => setNotice("")}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void save()}>
              {saving ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}
