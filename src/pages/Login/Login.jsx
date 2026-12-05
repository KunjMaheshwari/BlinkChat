import { useState } from "react";
import "./Login.css";
import assets from "../../assets/assets";
import { signup, login, resetPass } from "../../config/firebase";

const Login = () => {
  const [currState, setCurrState] = useState("Sign up");
  const [userName, setUserName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const onSubmitHandler = async (event) => {
    event.preventDefault();
    if (submitting) {
      return;
    }
    setSubmitting(true);
    try {
      if (currState === "Sign up") {
        await signup(userName, email, password);
      } else {
        await login(email, password);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const onResetPassword = async () => {
    if (submitting) {
      return;
    }
    setSubmitting(true);
    try {
      await resetPass(email);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login">
      <img className="logo" src={assets.logo_big} alt="BlinkChat logo" />
      <form onSubmit={onSubmitHandler} className="login-form">
        <h2>{currState}</h2>
        {currState === "Sign up" ? (
          <input
            onChange={(e) => setUserName(e.target.value)}
            value={userName}
            className="form-input"
            type="text"
            placeholder="username"
            autoComplete="username"
            maxLength={24}
            required
          />
        ) : null}
        <input
          onChange={(e) => setEmail(e.target.value)}
          value={email}
          className="form-input"
          type="email"
          placeholder="Email address"
          autoComplete="email"
          maxLength={254}
          required
        />
        <input
          onChange={(e) => setPassword(e.target.value)}
          value={password}
          className="form-input"
          type="password"
          placeholder="password"
          autoComplete={currState === "Sign up" ? "new-password" : "current-password"}
          minLength={currState === "Sign up" ? 8 : 1}
          maxLength={128}
          required
        />
        <button type="submit" disabled={submitting}>
          {submitting
            ? "Please wait..."
            : currState === "Sign up"
            ? "Create account"
            : "Login now"}
        </button>
        <div className="login-term">
          <input
            type="checkbox"
            checked={agreedTerms}
            onChange={(e) => setAgreedTerms(e.target.checked)}
            required={currState === "Sign up"}
          />
          <p>Agree to the terms of use & privacy policy.</p>
        </div>
        <div className="login-forgot">
          {currState === "Sign up" ? (
            <p className="login-toggle">
              Already have an account?{" "}
              <span onClick={() => setCurrState("Login")}>Login here</span>
            </p>
          ) : (
            <p className="login-toggle">
              Create an account{" "}
              <span onClick={() => setCurrState("Sign up")}>Click here</span>
            </p>
          )}
          {currState === "Login" ? (
            <p className="login-toggle">
              Forgot Password ?{" "}
              <span onClick={onResetPassword}>Click here</span>
            </p>
          ) : null}
        </div>
      </form>
    </div>
  );
};

export default Login;
