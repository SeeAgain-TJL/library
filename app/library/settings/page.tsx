import ProfileForm from "@/components/auth/ProfileForm";
import { requireUser } from "@/lib/auth/session";
export default async function Settings() {
  const { name, bio, image, username } = await requireUser("/library/settings");
  return (
    <div className="reader-space profile-room">
      <ProfileForm name={name} bio={bio} image={image} username={username} />
    </div>
  );
}
