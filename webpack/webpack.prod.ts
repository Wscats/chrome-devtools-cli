import * as merge from 'webpack-merge';
import * as webpack from 'webpack';
import common from './webpack.common';

const config: webpack.Configuration = merge(common, {
  mode: 'production',
});

export default config;