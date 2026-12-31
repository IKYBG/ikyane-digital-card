// Emergency stop until the Auth project is isolated. Never return success here.
export async function DELETE() {
  return Response.json(
    { error: 'Suppression temporairement suspendue. Réessayez plus tard.' },
    { status: 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
