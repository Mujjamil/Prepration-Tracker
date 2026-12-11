import { useRef, useState } from "react";
import template from "./tracker-prompt.txt?raw";

const goals = {
  "Learn a skill": "Build from prerequisites to independent practice. Include guided exercises and a final demonstration with a clear success criterion.",
  "Interview preparation": "Prepare for role-specific interviews. Include concise spoken answers, follow-up questions, realistic job tasks, and a timed mock interview.",
  "Exam preparation": "Organize the tracker around the exam objectives. Include recall questions, timed practice, and review of mistakes.",
  "Build a project": "Work toward a finished project. Break it into deliverables and include checks for whether each deliverable works.",
};

export default function PromptBuilder() {
  const [skill, setSkill] = useState("");
  const [goal, setGoal] = useState<keyof typeof goals>("Learn a skill");
  const [context, setContext] = useState("");
  const [prompt, setPrompt] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const editor = useRef<HTMLTextAreaElement>(null);

  async function copy() {
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt);
      setStatus("Prompt copied.");
    } catch {
      editor.current?.focus();
      editor.current?.select();
      setStatus("Prompt selected. Use your device’s Copy command.");
    }
  }

  return (
    <section className="prompt-builder" aria-labelledby="prompt-title">
      <h2 id="prompt-title">Build a tracker prompt</h2>
      <p>Choose a skill and goal, then copy your prompt into ChatGPT or Codex. Import the resulting tracker here.</p>
      <form onSubmit={event => {
        event.preventDefault();
        if (!skill.trim()) return;
        const inputs = `Topic: ${skill.trim()}\nGoal: ${goal}. ${goals[goal]}\n${context.trim() ? "My context: " + context.trim() + "\n" : ""}`;
        setPrompt(template.replace(/Topic: \[ENTER TOPIC\][\s\S]*?(?=Preferred file format:)/, () => inputs));
        setStatus("Suggested prompt ready to edit.");
      }}>
        <label>Skill or topic<input required value={skill} onChange={e => setSkill(e.target.value)} placeholder="e.g. MERN stack development" /></label>
        <label>Preparation goal<select value={goal} onChange={e => setGoal(e.target.value as keyof typeof goals)}>
          {Object.keys(goals).map(key => <option key={key}>{key}</option>)}
        </select></label>
        <label className="prompt-wide">Level, target role, or specific outcome (optional)
          <input value={context} onChange={e => setContext(e.target.value)} placeholder="e.g. Junior developer interview with a timed React task" />
        </label>
        <button className="primary" disabled={!skill.trim()}>{prompt ? "Regenerate prompt" : "Suggest a stronger prompt"}</button>
      </form>
      {prompt !== null && <div className="prompt-result">
        <label>Your editable prompt<textarea ref={editor} rows={9} value={prompt} onChange={e => { setPrompt(e.target.value); setStatus(""); }} /></label>
        <button type="button" className="primary" disabled={!prompt.trim()} onClick={copy}>Copy prompt</button>
      </div>}
      <small role="status">{status}</small>
    </section>
  );
}
