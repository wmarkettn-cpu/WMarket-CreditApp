import { Component } from "react";

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div data-testid="error-boundary" className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-lg font-bold text-[#1C1C1E]">Une erreur est survenue</p>
        <p className="max-w-sm text-sm text-[#8E8E93]">{String(this.state.error?.message ?? "")}</p>
        <button
          type="button"
          data-testid="error-reload-button"
          onClick={() => window.location.reload()}
          className="wm-focus min-h-[48px] rounded-xl bg-[#1C1C1E] px-5 font-bold text-white"
        >
          Recharger
        </button>
      </div>
    );
  }
}
