import { useContext } from "react";
import PropTypes from "prop-types";
import { Navigate } from "react-router-dom";
import { AppContext } from "../context/AppContextDefinition";

const ProtectedRoute = ({ children }) => {
  const { authUser, authLoading } = useContext(AppContext);

  if (authLoading) {
    return (
      <div className="chat">
        <p className="loading">Loading...</p>
      </div>
    );
  }

  if (!authUser) {
    return <Navigate to="/" replace />;
  }

  return children;
};

ProtectedRoute.propTypes = {
  children: PropTypes.node.isRequired,
};

export default ProtectedRoute;
