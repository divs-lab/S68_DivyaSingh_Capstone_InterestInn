const Note = require('../models/Note');

exports.getAllNotes = async (req, res) => {
  const notes = await Note.find({ user: req.user._id }).sort({ updatedAt: -1 });
  res.json({ status: 'success', data: notes });
};

exports.createNote = async (req, res) => {
  const note = await Note.create({
    title: req.body.title,
    content: req.body.content || '',
    category: req.body.category,
    user: req.user._id
  });
  res.status(201).json({ status: 'success', data: note });
};

exports.updateNote = async (req, res) => {
  const note = await Note.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    {
      title: req.body.title,
      content: req.body.content,
      category: req.body.category
    },
    { new: true, runValidators: true }
  );
  if (!note) return res.status(404).json({ status: 'fail', error: 'Note not found' });
  res.json({ status: 'success', data: note });
};

exports.deleteNote = async (req, res) => {
  const note = await Note.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!note) return res.status(404).json({ status: 'fail', error: 'Note not found' });
  res.status(204).end();
};
