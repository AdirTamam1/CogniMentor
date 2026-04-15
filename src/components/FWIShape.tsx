import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CubeColor, FWIShapeType, FWISize } from '../../packages/types';

interface FWIShapeProps {
  shape: FWIShapeType;
  color: CubeColor;
  size: FWISize;
}

const colorMap: Record<CubeColor, string> = {
  [CubeColor.Red]: '#F44336',    // Brighter red
  [CubeColor.Blue]: '#2196F3',   // Brighter blue
  [CubeColor.Yellow]: '#FFEB3B', // Brighter yellow
  [CubeColor.Green]: '#4CAF50',  // Not used in FWI but kept for compatibility
};

const shadowColorMap: Record<CubeColor, string> = {
  [CubeColor.Red]: '#B71C1C',
  [CubeColor.Blue]: '#0D47A1',
  [CubeColor.Yellow]: '#F57F17',
  [CubeColor.Green]: '#1B5E20',
};

export const FWIShape: React.FC<FWIShapeProps> = ({ shape, color, size }) => {
  const baseSize = size === 'big' ? 60 : 40;
  const mainColor = colorMap[color];
  const darkerColor = shadowColorMap[color];

  // Common styles for 3D effect (shadow/bevel)
  // We simulate 3D by having a container with the darker color and the main shape slightly smaller/offset or with borders.
  // For simplicity and React Native limitations without SVG/Images, we'll use elevation/shadow and borders.

  if (shape === 'square') {
    return (
      <View style={[
        styles.shapeContainer, 
        { width: baseSize, height: baseSize }
      ]}>
        {/* Shadow/Bevel bottom-right */}
        <View style={[
          styles.square,
          { 
            backgroundColor: mainColor,
            width: '100%',
            height: '100%',
            borderBottomWidth: 4,
            borderRightWidth: 4,
            borderColor: darkerColor,
            borderTopWidth: 2,
            borderLeftWidth: 2,
            borderTopColor: '#FFFFFF80', // Highlight
            borderLeftColor: '#FFFFFF80',
          }
        ]} />
      </View>
    );
  }

  if (shape === 'circle') {
    return (
      <View style={[
        styles.shapeContainer,
        { width: baseSize, height: baseSize }
      ]}>
        <View style={[
          styles.circle,
          {
            backgroundColor: mainColor,
            width: '100%',
            height: '100%',
            borderBottomWidth: 4,
            borderRightWidth: 4,
            borderColor: darkerColor,
            // Circles with borders look weird for bevels usually, but let's try gradients simulation via opacity overlay if possible, 
            // or just simple borders which makes it look like a button.
            // A better way for circle 3D is a simple radial gradient, but we don't have it standard.
            // Let's settle for shadow + border.
            borderRadius: baseSize / 2,
          }
        ]}>
           {/* Highlight spot */}
           <View style={{
             position: 'absolute',
             top: '15%',
             left: '15%',
             width: '25%',
             height: '25%',
             borderRadius: baseSize, // Make it round
             backgroundColor: 'rgba(255,255,255,0.6)'
           }} />
        </View>
      </View>
    );
  }

  if (shape === 'triangle') {
    // CSS Triangle
    // border-left/right: transparent
    // border-bottom: color
    
    // To make it look 3D is very hard with just borders. 
    // We will render a simple flat triangle with a drop shadow.
    return (
      <View style={[
        styles.shapeContainer,
        { width: baseSize, height: baseSize, alignItems: 'center', justifyContent: 'flex-end' }
      ]}>
        <View style={{
            width: 0,
            height: 0,
            backgroundColor: 'transparent',
            borderStyle: 'solid',
            borderLeftWidth: baseSize / 2,
            borderRightWidth: baseSize / 2,
            borderBottomWidth: baseSize,
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            borderBottomColor: mainColor,
            
        }}>
           {/* Inner highlight attempt (optional, might simplify to just flat triangle) */}
        </View>
      </View>
    );
  }

  return null;
};

const styles = StyleSheet.create({
  shapeContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    // Global shadow for the shape against the board
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  square: {
    borderRadius: 4,
  },
  circle: {
    // borderRadius set dynamically
  }
});
