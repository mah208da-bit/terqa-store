export type ReferralFriend = { friend_name: string | null; joined_at: string; rewarded: boolean };

export default function ReferralFriends({ lang, friends }: { lang: string; friends: ReferralFriend[] }) {
  const ar = lang === "ar";
  return (
    <section className="loyalty-center">
      <div className="loyalty-history">
        <div className="loyalty-history-head">
          <h3>{ar ? "أصدقاؤك اللي سجّلوا" : "Friends who joined"}</h3>
          <span>{friends.length}</span>
        </div>
        {friends.length > 0 ? (
          <ul>
            {friends.map((f, i) => (
              <li key={i}>
                <div>
                  <strong>{f.friend_name ?? (ar ? "صديق" : "Friend")}</strong>
                  <small>{new Date(f.joined_at).toLocaleDateString(ar ? "ar-SY-u-nu-latn" : "en-US")}</small>
                </div>
                <b className={f.rewarded ? "loyalty-positive" : undefined}>
                  {f.rewarded ? (ar ? "اشترى واستلم" : "Order delivered") : ar ? "لسا ما استلم طلب" : "No delivery yet"}
                </b>
              </li>
            ))}
          </ul>
        ) : (
          <p className="loyalty-no-history">{ar ? "لسا ما حدا سجّل من رابطك." : "No one has joined with your link yet."}</p>
        )}
      </div>
    </section>
  );
}
