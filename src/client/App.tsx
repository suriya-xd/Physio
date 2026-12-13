import { BodyViewer } from "./scene/BodyViewer";
import { BodyTypeToggle } from "./components/BodyTypeToggle";
import { TargetPicker } from "./components/TargetPicker";
import { ChatPanel } from "./components/ChatPanel";
import { Disclaimer } from "./components/Disclaimer";
import { useConsult } from "./state/useConsult";

// Dev-only: append ?debugAnchors to the URL to show every muscle's click point on the model.
const debugAnchors =
  import.meta.env.DEV && new URLSearchParams(window.location.search).has("debugAnchors");

export function App() {
  const consult = useConsult();
  const { bodyType, setBodyType, selection, select, pick, marker, pickHint } = consult;

  const picker = (
    <TargetPicker
      value={selection ? { targetId: selection.targetId, side: selection.side } : null}
      onChange={select}
    />
  );
  const hint = pickHint && (
    <p className="pick-hint" role="status">
      {pickHint}
    </p>
  );

  return (
    <div className="app">
      <header className="app-header">
        <h1>PhysioGuide</h1>
        <BodyTypeToggle value={bodyType} onChange={setBodyType} />
      </header>
      <main className="app-main">
        <section className="viewer" aria-label="3D body">
          <BodyViewer bodyType={bodyType} marker={marker} onPick={pick} debugAnchors={debugAnchors} />
        </section>
        <section className="panel">
          {selection ? (
            <>
              {hint}
              {picker}
              <ChatPanel consult={consult} />
            </>
          ) : (
            <>
              <p className="prompt">Tap the muscle where you feel pain, or choose it from the list.</p>
              {picker}
              {hint}
            </>
          )}
        </section>
      </main>
      <footer className="app-footer">
        <Disclaimer />
      </footer>
    </div>
  );
}
