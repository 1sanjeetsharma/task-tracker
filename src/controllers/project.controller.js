const projectModel = require('../models/project.model');

const createProject = async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) {
      return res.status(400).json({ status: 400, code: 'VALIDATION_ERROR', message: 'Project name is required' });
    }
    const project = await projectModel.createProject({
      organizationId: req.user.organization_id,
      name, description,
      createdBy: req.user.id,
    });
    res.status(201).json({ message: 'Project created', project });
  } catch (err) {
    console.error('createProject error:', err);
    res.status(500).json({ status: 500, code: 'SERVER_ERROR', message: 'Something went wrong' });
  }
};

const getProjects = async (req, res) => {
  try {
    const projects = await projectModel.getProjects(req.user.organization_id);
    res.json({ projects });
  } catch (err) {
    console.error('getProjects error:', err);
    res.status(500).json({ status: 500, code: 'SERVER_ERROR', message: 'Something went wrong' });
  }
};

module.exports = { createProject, getProjects };