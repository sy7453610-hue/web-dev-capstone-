import { Toaster } from "react-hot-toast";

const Toast = () => (
  <Toaster
    position="top-center"
    toastOptions={{
      duration: 3500,
      style: {
        borderRadius: "12px",
        background: "var(--surface-2)",
        color: "var(--text)",
        border: "1px solid var(--border)",
        boxShadow: "var(--shadow-soft)",
      },
      success: { iconTheme: { primary: "#FF2E4D", secondary: "#F5F5F7" } },
    }}
  />
);

export default Toast;
