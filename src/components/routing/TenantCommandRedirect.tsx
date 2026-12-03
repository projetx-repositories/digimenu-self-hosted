import { Navigate, useParams } from "react-router-dom";

export default function TenantCommandRedirect() {
  const { slug } = useParams<{ slug: string }>();
  const destination = slug ? `/r/${encodeURIComponent(slug)}/commander` : "/admin";

  return <Navigate to={destination} replace />;
}
