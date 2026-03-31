import * as merge from 'webpack-merge';
import * as webpack from 'webpack';
import common from './webpack.common';

const config: webpack.Configuration = merge(common, {
  devtool: 'inline-source-map',
  mode: 'development',
});

export default config;