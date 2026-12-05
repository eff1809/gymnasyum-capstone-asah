const productService = require('../services/productService')

const getProducts = async (req, res, next) => {
  try {
    const products = await productService.getAllProducts(req.query)

    return res.status(200).json({
      success: true,
      data: products
    })
  } catch (error) {
    return next(error)
  }
}

const getProductById = async (req, res, next) => {
  try {
    const { productId } = req.params
    const product = await productService.getProductById(productId)

    return res.status(200).json({
      success: true,
      data: product
    })
  } catch (error) {
    return next(error)
  }
}

const createProduct = async (req, res, next) => {
  try {
    const product = await productService.createProduct(req.body || {}, req.user.id)

    return res.status(201).json({
      success: true,
      data: product
    })
  } catch (error) {
    return next(error)
  }
}

const updateProduct = async (req, res, next) => {
  try {
    const { productId } = req.params
    const product = await productService.updateProduct(productId, req.body || {})

    return res.status(200).json({
      success: true,
      data: product
    })
  } catch (error) {
    return next(error)
  }
}

const deleteProduct = async (req, res, next) => {
  try {
    const { productId } = req.params
    const product = await productService.deleteProduct(productId)

    return res.status(200).json({
      success: true,
      data: product
    })
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct
}
