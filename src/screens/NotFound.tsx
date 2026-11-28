import { useRouter } from "../app/router";
import { Empty } from "../ui/primitives";

export function NotFound() {
  const { navigate } = useRouter();
  return (
    <Empty
      icon="info"
      title="Screen not found"
      text="This page does not exist in MS-Factory."
      action={
        <button type="button" className="btn btn--primary" onClick={() => navigate("/")}>
          Go to dashboard
        </button>
      }
    />
  );
}
