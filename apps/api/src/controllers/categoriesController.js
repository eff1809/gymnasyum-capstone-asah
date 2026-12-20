const categoryService = require('../services/categoryService')

const getCategories = async (req, res, next) => {
  try {
    const categories = await categoryService.getAllCategories(req.query)

    return res.status(200).json({
      success: true,
      data: categories
    })
  } catch (error) {
    return next(error)
  }
}

const getCategoryById = async (req, res, next) => {
  try {
    const { categoryId } = req.params
    const category = await categoryService.getCategoryById(categoryId)

    return res.status(200).json({
      success: true,
      data: category
    })
  } catch (error) {
    return next(error)
  }
}

const createCategory = async (req, res, next) => {
  try {
    const category = await categoryService.createCategory(req.body || {})

    return res.status(201).json({
      success: true,
      data: category
    })
  } catch (error) {
    return next(error)
  }
}

const updateCategory = async (req, res, next) => {
  try {
    const { categoryId } = req.params
    const category = await categoryService.updateCategory(categoryId, req.body || {})

    return res.status(200).json({
      success: true,
      data: category
    })
  } catch (error) {
    return next(error)
  }
}

const deleteCategory = async (req, res, next) => {
  try {
    const { categoryId } = req.params
    const result = await categoryService.deleteCategory(categoryId)

    return res.status(200).json({
      success: true,
      data: result
    })
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory
}