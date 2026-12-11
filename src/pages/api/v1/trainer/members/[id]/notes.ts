/**
 * POST   /api/v1/trainer/members/:id/notes  { body }    — add a coach note
 * DELETE /api/v1/trainer/members/:id/notes  { noteId }  — delete a note I wrote
 * Plan: trainer_workouts. Assigned members only.
 */
import type { NextApiResponse } from 'next';
import { withTrainerAuth, type TrainerAuthRequest } from '@/lib/auth/withTrainerAuth';
import { assertMyMember } from '@/lib/trainer/service';
import { addNote, deleteNote, logActivity } from '@/lib/gymadmin/members/actions';
import { InputError, ok, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: TrainerAuthRequest, res: NextApiResponse) {
  const db = req.db!;
  const memberId = String(req.query.id || '');
  try {
    await assertMyMember(db, req.trainer.id, memberId);
    if (req.method === 'POST') {
      const r = await addNote(db, memberId, req.trainer.name, req.body || {}, req.user!.id);
      await logActivity(db, memberId, 'note', 'Trainer added a note', req.trainer.name);
      return ok(res, r, 'Note added.', 201);
    }
    if (req.method === 'DELETE') {
      const noteId = String(req.body?.noteId ?? req.query.noteId ?? '');
      const note = await db.memberNote.findFirst({ where: { id: noteId, memberId }, select: { authorName: true, authorId: true } });
      if (!note) throw new InputError('Note not found.', 404);
      // notes written before authorId existed fall back to the author's name
      const mine = note.authorId ? note.authorId === req.user!.id : note.authorName === req.trainer.name;
      if (!mine) throw new InputError('You can only delete notes you wrote.', 403);
      return ok(res, await deleteNote(db, memberId, { noteId }), 'Note deleted.');
    }
    res.setHeader('Allow', ['POST', 'DELETE']);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not save the note.');
  }
}

export default withTrainerAuth(handler, { feature: 'trainer_workouts' });
